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
  to_org_id: Joi.number().integer().required(),
  reason: Joi.string().min(3).max(500).required(),
});
const decisionSchema = Joi.object({ decision: Joi.string().valid('accepted', 'declined').required() });

router.use(authenticate, requireVerified, authorize('org_partner'));

router.post('/', validate(createSchema), wrap(async (req, res) => {
  const d = req.body;
  const myOrg = req.user.org_id;
  if (!myOrg) throw new ApiError(400, 'Your account is not linked to an organization');
  if (d.to_org_id === myOrg) throw new ApiError(400, 'Cannot refer a case to your own organization');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = await client.query(
      `SELECT id, reference_no, org_id, reporter_id FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`, [d.case_id]);
    const cs = c.rows[0];
    if (!cs) throw new ApiError(404, 'Case not found');
    if (cs.org_id !== myOrg) throw new ApiError(403, 'Only the organization that holds the case can refer it');
    const to = await client.query(`SELECT id, name FROM organizations WHERE id = $1 AND status = 'verified' AND deleted_at IS NULL`, [d.to_org_id]);
    if (!to.rows.length) throw new ApiError(400, 'Target organization must be verified');
    const dup = await client.query(`SELECT id FROM referrals WHERE case_id = $1 AND to_org_id = $2 AND status = 'pending'`, [d.case_id, d.to_org_id]);
    if (dup.rows.length) throw new ApiError(409, 'A pending referral to this organization already exists');

    const r = await client.query(
      `INSERT INTO referrals (case_id, from_org_id, to_org_id, reason) VALUES ($1,$2,$3,$4) RETURNING *`,
      [d.case_id, myOrg, d.to_org_id, d.reason]);
    await logAudit(client, { userId: req.user.id, action: 'REFERRAL_CREATED', entityType: 'case',
      entityId: d.case_id, newValue: { to_org_id: d.to_org_id }, ip: req.ip });
    const members = await client.query(`SELECT id FROM users u WHERE org_id = $1 AND role_id = (SELECT id FROM roles WHERE name = 'org_partner')`, [d.to_org_id]);
    for (const m of members.rows) {
      await notify(client, m.id, `Case referral: ${cs.reference_no}`, d.reason, '/referrals');
    }
    await client.query('COMMIT');
    sendSuccess(res, r.rows[0], 'Referral sent', 201);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

router.get('/', wrap(async (req, res) => {
  const rows = await pool.query(
    `SELECT r.*, c.reference_no, fo.name AS from_org, tо.name AS to_org
     FROM referrals r JOIN cases c ON c.id = r.case_id
     JOIN organizations fo ON fo.id = r.from_org_id JOIN organizations tо ON tо.id = r.to_org_id
     WHERE r.from_org_id = $1 OR r.to_org_id = $1 ORDER BY r.created_at DESC`, [req.user.org_id]);
  sendSuccess(res, rows.rows);
}));

router.patch('/:id', validate(decisionSchema), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const f = await client.query(`SELECT * FROM referrals WHERE id = $1 FOR UPDATE`, [id]);
    const r = f.rows[0];
    if (!r || r.to_org_id !== req.user.org_id) throw new ApiError(404, 'Referral not found');
    if (r.status !== 'pending') throw new ApiError(409, 'This referral was already answered');

    await client.query(`UPDATE referrals SET status = $1, responded_by = $2, responded_at = NOW() WHERE id = $3`,
      [req.body.decision, req.user.id, id]);
    if (req.body.decision === 'accepted') {
      await client.query('UPDATE cases SET org_id = $1, updated_at = NOW() WHERE id = $2', [r.to_org_id, r.case_id]);
    }
    await logAudit(client, { userId: req.user.id, action: 'REFERRAL_' + req.body.decision.toUpperCase(),
      entityType: 'case', entityId: r.case_id, newValue: { org_id: r.to_org_id }, ip: req.ip });
    const senders = await client.query(`SELECT id FROM users WHERE org_id = $1`, [r.from_org_id]);
    for (const s of senders.rows) {
      await notify(client, s.id, `Referral ${req.body.decision}`, `Case referral #${id} was ${req.body.decision}.`, '/referrals');
    }
    await client.query('COMMIT');
    sendSuccess(res, { id, status: req.body.decision }, 'Referral ' + req.body.decision);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

module.exports = router;