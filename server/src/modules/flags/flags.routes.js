const router = require('express').Router();
const Joi = require('joi');
const pool = require('../../config/db');
const validate = require('../../middleware/validate');
const { authenticate, authorize, requireVerified } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

const createSchema = Joi.object({
  target_type: Joi.string().valid('case', 'sighting', 'user').required(),
  target_id: Joi.number().integer().required(),
  reason: Joi.string().min(5).max(500).required(),
});
const moderateSchema = Joi.object({ decision: Joi.string().valid('upheld', 'dismissed').required() });

router.use(authenticate, requireVerified);

router.post('/', validate(createSchema), wrap(async (req, res) => {
  const { target_type, target_id, reason } = req.body;
  const table = { case: 'cases', sighting: 'sightings', user: 'users' }[target_type];
  const t = await pool.query(`SELECT id FROM ${table} WHERE id = $1 AND deleted_at IS NULL`, [target_id]);
  if (!t.rows.length) throw new ApiError(404, 'Item to flag not found');
  const dup = await pool.query(
    `SELECT id FROM flags WHERE target_type = $1 AND target_id = $2 AND flagged_by = $3 AND status = 'open'`,
    [target_type, target_id, req.user.id]);
  if (dup.rows.length) throw new ApiError(409, 'You have already flagged this item');
  const r = await pool.query(
    `INSERT INTO flags (target_type, target_id, reason, flagged_by) VALUES ($1,$2,$3,$4) RETURNING *`,
    [target_type, target_id, reason, req.user.id]);
  await logAudit(null, { userId: req.user.id, action: 'FLAG_CREATED', entityType: target_type, entityId: target_id, ip: req.ip });
  sendSuccess(res, r.rows[0], 'Report submitted for moderation', 201);
}));

router.get('/', authorize('case_officer', 'admin'), wrap(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);
  const params = []; let w = '1=1';
  if (req.query.status) { params.push(req.query.status); w += ` AND f.status = $${params.length}`; }
  const total = await pool.query(`SELECT COUNT(*)::int AS count FROM flags f WHERE ${w}`, params);
  const rows = await pool.query(
    `SELECT f.*, u.name AS flagged_by_name FROM flags f LEFT JOIN users u ON u.id = f.flagged_by
     WHERE ${w} ORDER BY f.created_at DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
  sendSuccess(res, rows.rows, 'OK', 200, { page, limit, total: total.rows[0].count });
}));

router.patch('/:id', authorize('case_officer', 'admin'), validate(moderateSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const f = (await client.query('SELECT * FROM flags WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!f) throw new ApiError(404, 'Flag not found');
    if (f.status !== 'open') throw new ApiError(409, 'This flag was already moderated');

    await client.query('UPDATE flags SET status = $1, moderated_by = $2 WHERE id = $3', [req.body.decision, req.user.id, id]);
    if (req.body.decision === 'upheld') {
      if (f.target_type === 'sighting') {
        await client.query(
          `INSERT INTO sighting_status_history (sighting_id, from_status, to_status, changed_by, remarks)
           SELECT id, status, 'rejected', $1, 'Rejected after upheld flag' FROM sightings WHERE id = $2`, [req.user.id, f.target_id]);
        await client.query(`UPDATE sightings SET status = 'rejected', reviewed_by = $1, updated_at = NOW() WHERE id = $2`, [req.user.id, f.target_id]);
      } else if (f.target_type === 'case') {
        await client.query('UPDATE cases SET deleted_at = NOW() WHERE id = $1', [f.target_id]);
      } else if (req.user.role === 'admin') {
        await client.query('UPDATE users SET is_active = FALSE WHERE id = $1', [f.target_id]);
      } else {
        throw new ApiError(403, 'Only an admin can suspend a user');
      }
    }
    await logAudit(client, { userId: req.user.id, action: 'FLAG_' + req.body.decision.toUpperCase(),
      entityType: f.target_type, entityId: f.target_id, ip: req.ip });
    await client.query('COMMIT');
    sendSuccess(res, { id, status: req.body.decision }, 'Flag ' + req.body.decision);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

module.exports = router;