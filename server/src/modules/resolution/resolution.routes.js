const router = require('express').Router();
const Joi = require('joi');
const path = require('path');
const pool = require('../../config/db');
const validate = require('../../middleware/validate');
const { authenticate, authorize, requireVerified } = require('../../middleware/auth');
const { docUpload } = require('../../config/docUpload');
const { sendSuccess } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { notify } = require('../../utils/notify');

const STAFF = ['case_officer', 'admin'];
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

router.use(authenticate, requireVerified);

// Moves a case to a new status inside an open transaction
async function moveStatus(client, c, to, userId, remarks) {
  await client.query('UPDATE cases SET status = $1, updated_at = NOW() WHERE id = $2', [to, c.id]);
  await client.query(
    `INSERT INTO case_status_history (case_id, from_status, to_status, changed_by, remarks)
     VALUES ($1,$2,$3,$4,$5)`, [c.id, c.status, to, userId, remarks]);
}

// ---- Located-person verification: active -> located ----
const locatedSchema = Joi.object({
  method: Joi.string().min(3).max(50).required(),
  location_found: Joi.string().max(200).allow('', null),
  notes: Joi.string().max(1000).allow('', null),
  identity_confirmed: Joi.boolean().valid(true).required()
    .messages({ 'any.only': 'Identity must be confirmed before marking a person located' }),
});

router.post('/cases/:id/located', authorize(...STAFF), validate(locatedSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const d = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = (await client.query('SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id])).rows[0];
    if (!c) throw new ApiError(404, 'Case not found');
    if (c.status !== 'active') throw new ApiError(409, `Cannot mark located from status ${c.status}`);

    await client.query(
      `INSERT INTO located_verifications (case_id, verified_by, method, location_found, notes, identity_confirmed)
       VALUES ($1,$2,$3,$4,$5,TRUE)`, [id, req.user.id, d.method, d.location_found, d.notes]);
    await moveStatus(client, c, 'located', req.user.id, `Located and verified by ${d.method}`);
    await logAudit(client, { userId: req.user.id, action: 'CASE_LOCATED', entityType: 'case', entityId: id, ip: req.ip });
    await notify(client, c.reporter_id, `Good news on ${c.reference_no}`,
      'The person has been located and verified. An officer will contact you.', `/cases/${id}`);
    const w = await client.query('SELECT user_id FROM case_watchers WHERE case_id = $1', [id]);
    for (const x of w.rows) await notify(client, x.user_id, `Update on ${c.reference_no}`, 'The person has been located.', `/cases/${id}`);
    await client.query('COMMIT');
    sendSuccess(res, { id, status: 'located' }, 'Case marked as located');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

// ---- Reunification: located -> reunification_pending -> closed ----
const startSchema = Joi.object({ notes: Joi.string().max(500).allow('', null) });
router.post('/cases/:id/reunification/start', authorize(...STAFF), validate(startSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = (await client.query('SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id])).rows[0];
    if (!c) throw new ApiError(404, 'Case not found');
    if (c.status !== 'located') throw new ApiError(409, `Reunification can only start from located, not ${c.status}`);
    await moveStatus(client, c, 'reunification_pending', req.user.id, req.body.notes || 'Reunification started');
    await logAudit(client, { userId: req.user.id, action: 'REUNIFICATION_STARTED', entityType: 'case', entityId: id, ip: req.ip });
    await client.query('COMMIT');
    sendSuccess(res, { id, status: 'reunification_pending' }, 'Reunification started');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

const completeSchema = Joi.object({
  handed_to_name: Joi.string().min(2).max(100).required(),
  relationship: Joi.string().max(50).allow('', null),
  guardian_confirmed: Joi.boolean().valid(true).required()
    .messages({ 'any.only': 'Guardian identity must be confirmed before closing' }),
  notes: Joi.string().max(1000).allow('', null),
});
router.post('/cases/:id/reunification/complete', authorize(...STAFF), validate(completeSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const d = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = (await client.query('SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id])).rows[0];
    if (!c) throw new ApiError(404, 'Case not found');
    if (c.status !== 'reunification_pending') throw new ApiError(409, `Cannot complete from status ${c.status}`);

    await client.query(
      `INSERT INTO reunifications (case_id, authorized_by, handed_to_name, relationship, guardian_confirmed, notes)
       VALUES ($1,$2,$3,$4,TRUE,$5)`, [id, req.user.id, d.handed_to_name, d.relationship, d.notes]);
    await moveStatus(client, c, 'closed', req.user.id, `Reunited with ${d.handed_to_name}`);
    // Privacy: hide personal data once the case closes
    await client.query('UPDATE cases SET closed_at = NOW(), personal_data_hidden = TRUE WHERE id = $1', [id]);
    await client.query('UPDATE case_contacts SET phone = NULL, email = NULL WHERE case_id = $1', [id]);
    await logAudit(client, { userId: req.user.id, action: 'REUNIFICATION_COMPLETED', entityType: 'case', entityId: id, ip: req.ip });
    await notify(client, c.reporter_id, `Case ${c.reference_no} closed`, 'Reunification is complete.', `/cases/${id}`);
    await client.query('COMMIT');
    sendSuccess(res, { id, status: 'closed' }, 'Reunification completed, case closed');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

// ---- Evidence attachments with access levels ----
router.post('/cases/:id/attachments', docUpload.single('file'), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  if (!req.file) throw new ApiError(400, 'Please attach a file in the "file" field');
  const level = req.body.access_level || 'staff';
  if (!['staff', 'reporter', 'public'].includes(level)) throw new ApiError(400, 'Invalid access level');
  const c = (await pool.query('SELECT reporter_id FROM cases WHERE id = $1 AND deleted_at IS NULL', [id])).rows[0];
  if (!c) throw new ApiError(404, 'Case not found');
  if (!STAFF.includes(req.user.role) && c.reporter_id !== req.user.id) throw new ApiError(403, 'You do not have access to this case');
  const r = await pool.query(
    `INSERT INTO case_attachments (case_id, url, file_type, access_level, uploaded_by)
     VALUES ($1,$2,$3,$4,$5) RETURNING id, case_id, file_type, access_level, created_at`,
    [id, req.file.filename, req.file.mimetype, level, req.user.id]);
  await logAudit(null, { userId: req.user.id, action: 'ATTACHMENT_ADDED', entityType: 'case', entityId: id, ip: req.ip });
  sendSuccess(res, r.rows[0], 'File uploaded', 201);
}));

function visibleLevels(role, isOwner) {
  if (STAFF.includes(role)) return ['staff', 'reporter', 'public'];
  return isOwner ? ['reporter', 'public'] : ['public'];
}

router.get('/cases/:id/attachments', wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const c = (await pool.query('SELECT reporter_id FROM cases WHERE id = $1 AND deleted_at IS NULL', [id])).rows[0];
  if (!c) throw new ApiError(404, 'Case not found');
  const levels = visibleLevels(req.user.role, c.reporter_id === req.user.id);
  const r = await pool.query(
    `SELECT id, case_id, file_type, access_level, created_at FROM case_attachments
     WHERE case_id = $1 AND access_level = ANY($2) ORDER BY id`, [id, levels]);
  sendSuccess(res, r.rows);
}));

router.get('/attachments/:attId/download', wrap(async (req, res) => {
  const a = (await pool.query(
    `SELECT a.*, c.reporter_id FROM case_attachments a JOIN cases c ON c.id = a.case_id
     WHERE a.id = $1 AND c.deleted_at IS NULL`, [parseInt(req.params.attId)])).rows[0];
  if (!a) throw new ApiError(404, 'File not found');
  if (!visibleLevels(req.user.role, a.reporter_id === req.user.id).includes(a.access_level)) {
    throw new ApiError(403, 'You do not have access to this file');
  }
  await pool.query(
    `INSERT INTO data_access_logs (user_id, case_id, field_group, access_type) VALUES ($1,$2,'attachment','view')`,
    [req.user.id, a.case_id]);
  res.sendFile(path.join(__dirname, '../../../uploads', a.url));
}));

// ---- Map points (privacy-safe, active/located cases only) ----
router.get('/map', wrap(async (req, res) => {
  const staff = STAFF.includes(req.user.role);
  const cases = await pool.query(
    `SELECT reference_no, last_seen_city AS city, status, lat, lng, last_seen_at AS time
     FROM cases WHERE deleted_at IS NULL AND lat IS NOT NULL AND lng IS NOT NULL
       AND status IN ('active','located') ${staff ? '' : "AND privacy_level <> 'restricted'"}`);
  const sightings = await pool.query(
    `SELECT c.reference_no, s.city, s.lat, s.lng, s.seen_at AS time
     FROM sightings s JOIN cases c ON c.id = s.case_id
     WHERE s.deleted_at IS NULL AND s.status = 'credible' AND s.lat IS NOT NULL AND s.lng IS NOT NULL
       AND c.deleted_at IS NULL ${staff ? '' : "AND c.privacy_level <> 'restricted'"}`);
  sendSuccess(res, { last_seen: cases.rows, credible_sightings: sightings.rows });
}));

// ---- Reunification timeline statistics ----
router.get('/stats/resolution', authorize(...STAFF), wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT COUNT(*)::int AS closed_cases,
            ROUND(AVG(EXTRACT(EPOCH FROM (closed_at - created_at)) / 86400)::numeric, 1) AS avg_days_to_resolve,
            ROUND(MIN(EXTRACT(EPOCH FROM (closed_at - created_at)) / 86400)::numeric, 1) AS fastest_days,
            ROUND(MAX(EXTRACT(EPOCH FROM (closed_at - created_at)) / 86400)::numeric, 1) AS slowest_days
     FROM cases WHERE status = 'closed' AND closed_at IS NOT NULL AND deleted_at IS NULL`);
  sendSuccess(res, r.rows[0]);
}));

// ---- Volunteer activity and organization workload (CSV) ----
router.get('/reports/org-workload', authorize('admin', 'org_partner'), wrap(async (req, res) => {
  const params = []; let where = '1=1';
  if (req.user.role === 'org_partner') { params.push(req.user.org_id); where = 'o.id = $1'; }
  const rows = (await pool.query(
    `SELECT o.name AS organization, u.name AS volunteer,
            COUNT(t.id)::int AS tasks_total,
            COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS tasks_done,
            COUNT(t.id) FILTER (WHERE t.status <> 'done')::int AS tasks_open
     FROM organizations o
     LEFT JOIN volunteer_tasks t ON t.org_id = o.id
     LEFT JOIN users u ON u.id = t.assigned_to
     WHERE ${where} GROUP BY o.name, u.name ORDER BY o.name, u.name`, params)).rows;
  const headers = rows.length ? Object.keys(rows[0]) : ['no_data'];
  const esc = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=org-workload.csv');
  res.send([headers.join(',')].concat(rows.map((r) => headers.map((h) => esc(r[h])).join(','))).join('\n'));
}));

module.exports = router;