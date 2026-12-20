const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { notify } = require('../../utils/notify');

async function listPending(page, limit) {
  const offset = (page - 1) * limit;
  const rows = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.verification_status = 'pending' AND u.deleted_at IS NULL
     ORDER BY u.created_at LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  const total = await pool.query(
    `SELECT COUNT(*)::int AS count FROM users
     WHERE verification_status = 'pending' AND deleted_at IS NULL`
  );
  return { rows: rows.rows, meta: { page, limit, total: total.rows[0].count } };
}

async function decide(adminId, userId, decision, remarks, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      'SELECT id, verification_status FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
      [userId]
    );
    if (!found.rows.length) throw new ApiError(404, 'User not found');
    const oldStatus = found.rows[0].verification_status;
    if (oldStatus !== 'pending') throw new ApiError(409, 'This user is not awaiting verification');

    const newStatus = decision === 'approved' ? 'verified' : 'rejected';
    await client.query('UPDATE users SET verification_status = $1 WHERE id = $2', [newStatus, userId]);

    await client.query(
      `INSERT INTO verification_requests (user_id, status, reviewed_by, remarks)
       VALUES ($1, $2, $3, $4)`,
      [userId, decision, adminId, remarks || null]
    );

    await logAudit(client, {
      userId: adminId,
      action: 'USER_VERIFICATION_' + decision.toUpperCase(),
      entityType: 'user',
      entityId: userId,
      oldValue: { verification_status: oldStatus },
      newValue: { verification_status: newStatus, remarks },
      ip,
    });

    await notify(client, userId, 'Account ' + decision,
      decision === 'approved'
        ? 'Your account has been verified. You can now access all features.'
        : 'Your verification was rejected. ' + (remarks || ''));

    await client.query('COMMIT');
    return { id: userId, verification_status: newStatus };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listPending, decide };