const router = require('express').Router();
const pool = require('../../config/db');
const { authenticate } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const unreadOnly = req.query.unread === 'true';
    const where = 'user_id = $1' + (unreadOnly ? ' AND is_read = FALSE' : '');
    const rows = await pool.query(
      `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`, [req.user.id]);
    const counts = await pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread
       FROM notifications WHERE user_id = $1`, [req.user.id]);
    sendSuccess(res, rows.rows, 'OK', 200, { page, limit, ...counts.rows[0] });
  } catch (err) { next(err); }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
    sendSuccess(res, null, 'All notifications marked as read');
  } catch (err) { next(err); }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const r = await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id',
      [parseInt(req.params.id), req.user.id]);
    if (!r.rows.length) throw new ApiError(404, 'Notification not found');
    sendSuccess(res, { id: r.rows[0].id }, 'Marked as read');
  } catch (err) { next(err); }
});

module.exports = router;