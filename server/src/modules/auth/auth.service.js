const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { input } = require('../../config/runtime');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, org_id: user.org_id },
    input.jwtSecret.expose(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

async function register({ name, email, password, phone, role }) {
  const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (exists.rows.length) throw new ApiError(409, 'Email is already registered');

  const roleRow = await pool.query('SELECT id FROM roles WHERE name = $1', [role]);
  if (!roleRow.rows.length) throw new ApiError(400, 'Invalid role');

  // Officers and org partners must be approved by an admin before they can work
  const needsApproval = role === 'case_officer' || role === 'org_partner';
  const verification = needsApproval ? 'pending' : 'unverified';

  const hash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, phone, role_id, verification_status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, email, phone, verification_status`,
    [name, email.toLowerCase(), hash, phone || null, roleRow.rows[0].id, verification]
  );
  const user = { ...result.rows[0], role, org_id: null };
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.password_hash, u.org_id, u.is_active,
            u.verification_status, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1 AND u.deleted_at IS NULL`,
    [email.toLowerCase()]
  );
  const row = result.rows[0];
  if (!row) throw new ApiError(401, 'Invalid email or password');
  if (!row.is_active) throw new ApiError(403, 'Account is deactivated');

  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) throw new ApiError(401, 'Invalid email or password');

  const { password_hash, ...user } = row;
  return { user, token: signToken(user) };
}

async function getMe(userId) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.org_id, u.verification_status, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [userId]
  );
  if (!result.rows.length) throw new ApiError(404, 'User not found');
  return result.rows[0];
}

module.exports = { register, login, getMe };