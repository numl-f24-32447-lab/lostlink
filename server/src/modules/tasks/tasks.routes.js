const router = require('express').Router();
const Joi = require('joi');
const pool = require('../../config/db');
const validate = require('../../middleware/validate');
const { authenticate, authorize, requireVerified } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { notify } = require('../../utils/notify');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

const createSchema = Joi.object({
  case_id: Joi.number().integer().required(),
  assigned_to: Joi.number().integer().required(),
  title: Joi.string().min(3).max(150).required(),
  description: Joi.string().max(1000).allow('', null),
  area: Joi.string().max(120).allow('', null),
  due_date: Joi.date().allow(null),
});
const statusSchema = Joi.object({ status: Joi.string().valid('in_progress', 'done').required() });

router.use(authenticate, requireVerified);

router.post('/', authorize('org_partner'), validate(createSchema), wrap(async (req, res) => {
  const d = req.body;
  if (!req.user.org_id) throw new ApiError(400, 'Your account is not linked to an organization');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = await client.query(
      `SELECT id, reference_no FROM cases WHERE id = $1 AND deleted_at IS NULL
       AND status IN ('active','located')`, [d.case_id]);
    if (!c.rows.length) throw new ApiError(404, 'Active case not found');
    const v = await client.query(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND r.name = 'volunteer' AND u.org_id = $2 AND u.is_active AND u.deleted_at IS NULL`,
      [d.assigned_to, req.user.org_id]);
    if (!v.rows.length) throw new ApiError(400, 'Volunteer must belong to your organization');

    const t = await client.query(
      `INSERT INTO volunteer_tasks (case_id, org_id, assigned_to, created_by, title, description, area, due_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [d.case_id, req.user.org_id, d.assigned_to, req.user.id, d.title, d.description, d.area, d.due_date]);
    await logAudit(client, { userId: req.user.id, action: 'TASK_CREATED', entityType: 'task',
      entityId: t.rows[0].id, newValue: { case_id: d.case_id, assigned_to: d.assigned_to }, ip: req.ip });
    await notify(client, d.assigned_to, `New task for ${c.rows[0].reference_no}`, d.title, '/tasks');
    await client.query('COMMIT');
    sendSuccess(res, t.rows[0], 'Task created', 201);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

router.get('/', authorize('volunteer', 'org_partner', 'admin'), wrap(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);
  const where = ['1=1']; const params = [];
  if (req.user.role === 'volunteer') { params.push(req.user.id); where.push(`t.assigned_to = $${params.length}`); }
  if (req.user.role === 'org_partner') { params.push(req.user.org_id); where.push(`t.org_id = $${params.length}`); }
  if (req.query.status) { params.push(req.query.status); where.push(`t.status = $${params.length}`); }
  const w = where.join(' AND ');
  const total = await pool.query(`SELECT COUNT(*)::int AS count FROM volunteer_tasks t WHERE ${w}`, params);
  const rows = await pool.query(
    `SELECT t.*, c.reference_no, u.name AS volunteer_name FROM volunteer_tasks t
     JOIN cases c ON c.id = t.case_id LEFT JOIN users u ON u.id = t.assigned_to
     WHERE ${w} ORDER BY t.due_date NULLS LAST, t.id DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
  sendSuccess(res, rows.rows, 'OK', 200, { page, limit, total: total.rows[0].count });
}));

router.patch('/:id/status', authorize('volunteer'), validate(statusSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const t = (await pool.query('SELECT * FROM volunteer_tasks WHERE id = $1 AND assigned_to = $2', [id, req.user.id])).rows[0];
  if (!t) throw new ApiError(404, 'Task not found');
  const allowed = { assigned: ['in_progress', 'done'], in_progress: ['done'], done: [] };
  if (!allowed[t.status].includes(req.body.status)) {
    throw new ApiError(409, `Cannot change task from ${t.status} to ${req.body.status}`);
  }
  const completedAt = req.body.status === 'done' ? new Date() : null;
  const r = await pool.query(
    `UPDATE volunteer_tasks SET status = $1, completed_at = $2 WHERE id = $3 RETURNING *`,
    [req.body.status, completedAt, id]);
  await logAudit(null, { userId: req.user.id, action: 'TASK_STATUS_CHANGED', entityType: 'task',
    entityId: id, oldValue: { status: t.status }, newValue: { status: req.body.status }, ip: req.ip });
  sendSuccess(res, r.rows[0], 'Task updated');
}));

module.exports = router;