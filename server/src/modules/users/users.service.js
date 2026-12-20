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

const SORTS = { newest: 'u.created_at DESC', oldest: 'u.created_at ASC', name: 'u.name ASC' };

async function listUsers(q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 50);
  const where = ['u.deleted_at IS NULL'];
  const params = [];
  if (q.search) {
    params.push(q.search);
    where.push(`(u.name ILIKE '%' || $${params.length} || '%' OR u.email ILIKE '%' || $${params.length} || '%')`);
  }
  if (q.role) { params.push(q.role); where.push(`r.name = $${params.length}`); }
  if (q.verification) { params.push(q.verification); where.push(`u.verification_status = $${params.length}`); }
  if (q.active === 'true' || q.active === 'false') {
    params.push(q.active === 'true');
    where.push(`u.is_active = $${params.length}`);
  }
  const whereSql = where.join(' AND ');
  const orderBy = SORTS[q.sort] || SORTS.newest;

  const total = await pool.query(
    `SELECT COUNT(*)::int AS count FROM users u JOIN roles r ON r.id = u.role_id WHERE ${whereSql}`, params);
  const rows = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.is_active, u.verification_status, u.org_id,
            u.created_at, r.name AS role, o.name AS org_name
     FROM users u JOIN roles r ON r.id = u.role_id
     LEFT JOIN organizations o ON o.id = u.org_id
     WHERE ${whereSql} ORDER BY ${orderBy}
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
  return { rows: rows.rows, meta: { page, limit, total: total.rows[0].count } };
}

async function setActive(adminId, id, isActive, ip) {
  if (id === adminId) throw new ApiError(400, 'You cannot change your own account status');
  const r = await pool.query(
    'UPDATE users SET is_active = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING id, is_active', [isActive, id]);
  if (!r.rows.length) throw new ApiError(404, 'User not found');
  await logAudit(null, {
    userId: adminId, action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'user', entityId: id, newValue: { is_active: isActive }, ip });
  return r.rows[0];
}

async function softDeleteUser(adminId, id, ip) {
  if (id === adminId) throw new ApiError(400, 'You cannot delete your own account');
  const r = await pool.query(
    'UPDATE users SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id', [id]);
  if (!r.rows.length) throw new ApiError(404, 'User not found');
  await logAudit(null, { userId: adminId, action: 'USER_ARCHIVED', entityType: 'user', entityId: id, ip });
  return { id, archived: true };
}

async function assignOrg(adminId, id, orgId, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (orgId !== null) {
      const o = await client.query(
        `SELECT id, name FROM organizations WHERE id = $1 AND status = 'verified' AND deleted_at IS NULL`, [orgId]);
      if (!o.rows.length) throw new ApiError(400, 'Organization must exist and be verified');
    }
    const u = await client.query(
      'UPDATE users SET org_id = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING id, org_id', [orgId, id]);
    if (!u.rows.length) throw new ApiError(404, 'User not found');
    await logAudit(client, {
      userId: adminId, action: 'USER_ORG_ASSIGNED', entityType: 'user', entityId: id,
      newValue: { org_id: orgId }, ip });
    await notify(client, id, 'Organization updated',
      orgId ? 'You have been linked to an organization.' : 'You have been removed from your organization.');
    await client.query('COMMIT');
    return u.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listPending, decide, listUsers, setActive, softDeleteUser, assignOrg };