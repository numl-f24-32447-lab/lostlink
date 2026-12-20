const router = require('express').Router();
const pool = require('../../config/db');
const { authenticate, authorize } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');

router.use(authenticate, authorize('admin'));

async function paged(table, joinCase, req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const params = [];
    let where = '1=1';
    if (req.query.entity_type && table === 'audit_logs') {
      params.push(req.query.entity_type);
      where += ` AND l.entity_type = $${params.length}`;
    }
    if (req.query.case_id && table === 'data_access_logs') {
      params.push(parseInt(req.query.case_id) || 0);
      where += ` AND l.case_id = $${params.length}`;
    }
    const total = await pool.query(`SELECT COUNT(*)::int AS count FROM ${table} l WHERE ${where}`, params);
    const rows = await pool.query(
      `SELECT l.*, u.name AS user_name ${joinCase ? ', c.reference_no' : ''}
       FROM ${table} l LEFT JOIN users u ON u.id = l.user_id
       ${joinCase ? 'LEFT JOIN cases c ON c.id = l.case_id' : ''}
       WHERE ${where} ORDER BY l.created_at DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
    sendSuccess(res, rows.rows, 'OK', 200, { page, limit, total: total.rows[0].count });
  } catch (err) { next(err); }
}

router.get('/logs', (req, res, next) => paged('audit_logs', false, req, res, next));
router.get('/data-access', (req, res, next) => paged('data_access_logs', true, req, res, next));

module.exports = router;