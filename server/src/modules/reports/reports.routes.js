const router = require('express').Router();
const PDFDocument = require('pdfkit');
const pool = require('../../config/db');
const { authenticate, authorize, optionalAuth, requireVerified } = require('../../middleware/auth');
const { sendSuccess } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');
const { ageRange } = require('../../utils/serializeCase');

const STAFF = ['case_officer', 'admin'];

function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = v instanceof Date ? v.toISOString() : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function sendCsv(res, filename, rows) {
  const headers = rows.length ? Object.keys(rows[0]) : ['no_data'];
  const lines = [headers.join(',')].concat(rows.map((r) => headers.map((h) => csvEscape(r[h])).join(',')));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
  res.send(lines.join('\n'));
}
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

// ---------- PUBLIC STATS (no identities) ----------
router.get('/public-stats', wrap(async (req, res) => {
  const byStatus = await pool.query(
    `SELECT status, COUNT(*)::int AS count FROM cases
     WHERE deleted_at IS NULL AND status IN ('active','located','reunification_pending','closed')
     GROUP BY status`);
  const byCity = await pool.query(
    `SELECT last_seen_city AS city, COUNT(*)::int AS count FROM cases
     WHERE deleted_at IS NULL AND status IN ('active','located','closed')
     GROUP BY last_seen_city HAVING COUNT(*) >= 1 ORDER BY count DESC LIMIT 10`);
  sendSuccess(res, { by_status: byStatus.rows, by_city: byCity.rows });
}));

router.use(authenticate, requireVerified);

// ---------- DASHBOARD ----------
router.get('/dashboard', authenticate, wrap(async (req, res) => {
  const u = req.user;
  let data = {};
  if (STAFF.includes(u.role)) {
    const cases = await pool.query(
      `SELECT status, COUNT(*)::int AS count FROM cases WHERE deleted_at IS NULL GROUP BY status`);
    const pendingCases = await pool.query(
      `SELECT COUNT(*)::int AS n FROM cases WHERE status = 'pending_verification' AND deleted_at IS NULL`);
    const pendingSightings = await pool.query(
      `SELECT COUNT(*)::int AS n FROM sightings WHERE status IN ('new','under_review') AND deleted_at IS NULL`);
    const overdue = await pool.query(
      `SELECT COUNT(*)::int AS n FROM cases
       WHERE status = 'pending_verification' AND created_at < NOW() - INTERVAL '2 days' AND deleted_at IS NULL`);
    const aging = await pool.query(
      `SELECT id, reference_no, status, EXTRACT(DAY FROM NOW() - created_at)::int AS days_open
       FROM cases WHERE status IN ('active','verified') AND deleted_at IS NULL
       ORDER BY created_at LIMIT 5`);
    data = { cases_by_status: cases.rows, pending_verification: pendingCases.rows[0].n,
      pending_sightings: pendingSightings.rows[0].n, overdue_reviews: overdue.rows[0].n, oldest_open_cases: aging.rows };
    if (u.role === 'admin') {
      const users = await pool.query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE verification_status = 'pending')::int AS pending_verifications
         FROM users WHERE deleted_at IS NULL`);
      data.users = users.rows[0];
    }
  } else {
    const mine = await pool.query(
      `SELECT status, COUNT(*)::int AS count FROM cases
       WHERE reporter_id = $1 AND deleted_at IS NULL GROUP BY status`, [u.id]);
    const sightings = await pool.query(
      `SELECT status, COUNT(*)::int AS count FROM sightings
       WHERE reporter_id = $1 AND deleted_at IS NULL GROUP BY status`, [u.id]);
    const pendingInfo = await pool.query(
      `SELECT COUNT(*)::int AS n FROM info_requests r JOIN sightings s ON s.id = r.sighting_id
       WHERE s.reporter_id = $1 AND r.status = 'open'`, [u.id]);
    const unread = await pool.query(
      'SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = FALSE', [u.id]);
    data = { my_cases_by_status: mine.rows, my_sightings_by_status: sightings.rows,
      pending_info_requests: pendingInfo.rows[0].n, unread_notifications: unread.rows[0].n };
  }
  sendSuccess(res, data);
}));

// ---------- REPORT 1: Official case summary (PDF) ----------
router.get('/case-summary/:id', authenticate, authorize(...STAFF), wrap(async (req, res) => {
  const id = parseInt(req.params.id);
  const c = (await pool.query('SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL', [id])).rows[0];
  if (!c) throw new ApiError(404, 'Case not found');
  const history = (await pool.query(
    `SELECT h.to_status, h.remarks, h.changed_at, u.name FROM case_status_history h
     LEFT JOIN users u ON u.id = h.changed_by WHERE h.case_id = $1 ORDER BY h.changed_at, h.id`, [id])).rows;
  const sightings = (await pool.query(
    `SELECT seen_at, city, area, status FROM sightings WHERE case_id = $1 AND deleted_at IS NULL ORDER BY seen_at`, [id])).rows;

  await pool.query(
    `INSERT INTO data_access_logs (user_id, case_id, field_group, access_type) VALUES ($1,$2,'case_summary','export')`,
    [req.user.id, id]);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=${c.reference_no}-summary.pdf`);
  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);
  doc.fontSize(20).text('Lost Link - Official Case Summary', { align: 'center' }).moveDown();
  doc.fontSize(12).text(`Reference: ${c.reference_no}`).text(`Status: ${c.status}`)
    .text(`Name: ${c.full_name}`).text(`Gender: ${c.gender || '-'}   Age: ${c.age ?? '-'} (${ageRange(c.age) || '-'})`)
    .text(`Last seen: ${new Date(c.last_seen_at).toLocaleString()} at ${c.last_seen_area || ''}, ${c.last_seen_city}`)
    .text(`Description: ${c.description || '-'}`).text(`Privacy level: ${c.privacy_level}`).moveDown();
  doc.fontSize(14).text('Status history').fontSize(11);
  history.forEach((h) => doc.text(`${new Date(h.changed_at).toLocaleString()}  ${h.to_status}  by ${h.name || '-'}  ${h.remarks || ''}`));
  doc.moveDown().fontSize(14).text('Sightings').fontSize(11);
  if (!sightings.length) doc.text('None recorded');
  sightings.forEach((s) => doc.text(`${new Date(s.seen_at).toLocaleString()}  ${s.area || ''} ${s.city}  [${s.status}]`));
  doc.moveDown().fontSize(9).text(`Generated ${new Date().toLocaleString()} by ${req.user.role} #${req.user.id}`);
  doc.end();
}));

// ---------- REPORT 2: Sighting verification turnaround (CSV) ----------
router.get('/sighting-turnaround', authenticate, authorize(...STAFF), wrap(async (req, res) => {
  const rows = (await pool.query(
    `SELECT s.id AS sighting_id, c.reference_no, s.status, s.created_at AS submitted_at,
            MIN(h.changed_at) FILTER (WHERE h.to_status IN ('credible','rejected','escalated')) AS decided_at,
            ROUND(EXTRACT(EPOCH FROM (MIN(h.changed_at) FILTER (WHERE h.to_status IN ('credible','rejected','escalated')) - s.created_at))/3600, 1) AS hours_to_decision
     FROM sightings s JOIN cases c ON c.id = s.case_id
     LEFT JOIN sighting_status_history h ON h.sighting_id = s.id
     WHERE s.deleted_at IS NULL GROUP BY s.id, c.reference_no ORDER BY s.id`)).rows;
  if (req.query.format === 'json') return sendSuccess(res, rows);
  sendCsv(res, 'sighting-turnaround.csv', rows);
}));

// ---------- REPORT 3: Cases by area / date / age range (CSV) ----------
router.get('/cases-analytics', authenticate, authorize(...STAFF), wrap(async (req, res) => {
  const rows = (await pool.query(
    `SELECT last_seen_city AS city, COALESCE(last_seen_area,'-') AS area,
            TO_CHAR(created_at, 'YYYY-MM') AS month,
            CASE WHEN age IS NULL THEN 'unknown' ELSE (age/5*5) || '-' || (age/5*5+4) END AS age_range,
            COUNT(*)::int AS cases
     FROM cases WHERE deleted_at IS NULL
     GROUP BY 1,2,3,4 ORDER BY month DESC, city`)).rows;
  if (req.query.format === 'json') return sendSuccess(res, rows);
  sendCsv(res, 'cases-analytics.csv', rows);
}));

module.exports = router;