const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { notify } = require('../../utils/notify');

async function createOrg(user, data, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const me = await client.query('SELECT org_id FROM users WHERE id = $1 FOR UPDATE', [user.id]);
    if (me.rows[0].org_id) throw new ApiError(409, 'You already belong to an organization');

    const org = await client.query(
      `INSERT INTO organizations (name, registration_no, type, contact_email)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [data.name, data.registration_no, data.type || null, data.contact_email || null]);
    const o = org.rows[0];

    await client.query('UPDATE users SET org_id = $1 WHERE id = $2', [o.id, user.id]);
    await client.query(
      `INSERT INTO verification_requests (user_id, org_id, status) VALUES ($1,$2,'pending')`,
      [user.id, o.id]);
    await logAudit(client, {
      userId: user.id, action: 'ORG_CREATED', entityType: 'organization', entityId: o.id,
      newValue: { name: o.name, registration_no: o.registration_no }, ip });

    const admins = await client.query(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'admin' AND u.deleted_at IS NULL`);
    for (const a of admins.rows) {
      await notify(client, a.id, 'Organization awaiting verification',
        `${o.name} has registered and needs review.`, '/admin/organizations');
    }

    await client.query('COMMIT');
    return o;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listOrgs(user, q) {
  // Everyone except admin only gets the short list of verified orgs (used for dropdowns)
  if (user.role !== 'admin') {
    const r = await pool.query(
      `SELECT id, name, type FROM organizations
       WHERE status = 'verified' AND deleted_at IS NULL ORDER BY name`);
    return { rows: r.rows, meta: null };
  }

  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 50);
  const where = ['deleted_at IS NULL'];
  const params = [];
  if (q.status) { params.push(q.status); where.push(`status = $${params.length}`); }
  if (q.search) {
    params.push(q.search);
    where.push(`(name ILIKE '%' || $${params.length} || '%' OR registration_no ILIKE '%' || $${params.length} || '%')`);
  }
  const whereSql = where.join(' AND ');

  const total = await pool.query(`SELECT COUNT(*)::int AS count FROM organizations WHERE ${whereSql}`, params);
  const rows = await pool.query(
    `SELECT * FROM organizations WHERE ${whereSql} ORDER BY created_at DESC
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
  return { rows: rows.rows, meta: { page, limit, total: total.rows[0].count } };
}

async function myOrg(user) {
  const org = await pool.query(
    `SELECT o.* FROM organizations o JOIN users u ON u.org_id = o.id
     WHERE u.id = $1 AND o.deleted_at IS NULL`, [user.id]);
  if (!org.rows.length) return null;
  const members = await pool.query(
    `SELECT u.id, u.name, u.email, r.name AS role, u.verification_status
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.org_id = $1 AND u.deleted_at IS NULL ORDER BY u.name`, [org.rows[0].id]);
  return { ...org.rows[0], members: members.rows };
}

async function decideOrg(adminId, id, decision, remarks, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      'SELECT * FROM organizations WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    const o = found.rows[0];
    if (!o) throw new ApiError(404, 'Organization not found');
    if (o.status !== 'pending') throw new ApiError(409, 'This organization is not awaiting verification');

    const newStatus = decision === 'approved' ? 'verified' : 'rejected';
    await client.query('UPDATE organizations SET status = $1 WHERE id = $2', [newStatus, id]);
    await client.query(
      `UPDATE verification_requests SET status = $1, reviewed_by = $2, remarks = $3
       WHERE org_id = $4 AND status = 'pending'`, [decision, adminId, remarks || null, id]);
    await logAudit(client, {
      userId: adminId, action: 'ORG_VERIFICATION_' + decision.toUpperCase(),
      entityType: 'organization', entityId: id,
      oldValue: { status: o.status }, newValue: { status: newStatus, remarks }, ip });

    const members = await client.query('SELECT id FROM users WHERE org_id = $1', [id]);
    for (const m of members.rows) {
      await notify(client, m.id, `Organization ${decision}`,
        decision === 'approved'
          ? `${o.name} has been verified.`
          : `${o.name} was rejected. ${remarks || ''}`);
    }

    await client.query('COMMIT');
    return { id, status: newStatus };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createOrg, listOrgs, myOrg, decideOrg };