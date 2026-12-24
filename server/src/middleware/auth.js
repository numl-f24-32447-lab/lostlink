const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { input } = require('../config/runtime');
const ApiError = require('../utils/ApiError');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'Authentication required'));

  try {
    req.user = jwt.verify(token, input.jwtSecret.expose());
    next();
  } catch (err) {
    next(new ApiError(401, 'Invalid or expired token'));
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to do this'));
    }
    next();
  };
}

// Lets anonymous requests through, but still reads the token if one is sent
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try { req.user = jwt.verify(token, input.jwtSecret.expose()); } catch (err) { /* ignore */ }
  }
  next();
}

// Blocks deactivated users, and officers/org partners who are not yet verified.
// Also refreshes org_id from the database, because the JWT copy can be stale.
async function requireVerified(req, res, next) {
  try {
    const r = await pool.query(
      'SELECT is_active, verification_status, org_id, deleted_at FROM users WHERE id = $1', [req.user.id]);
    const u = r.rows[0];
    if (!u || u.deleted_at || !u.is_active) {
      return next(new ApiError(403, 'Your account is deactivated'));
    }
    if (['case_officer', 'org_partner'].includes(req.user.role) && u.verification_status !== 'verified') {
      return next(new ApiError(403, 'Your account is awaiting admin verification'));
    }
    req.user.org_id = u.org_id;
    next();
  } catch (err) { next(err); }
}

module.exports = { authenticate, authorize, optionalAuth, requireVerified };