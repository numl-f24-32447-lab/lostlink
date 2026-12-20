const pool = require('../config/db');

// Pass a transaction client as `db` to keep the log inside the transaction
async function logAudit(db, { userId, action, entityType, entityId, oldValue = null, newValue = null, ip = null }) {
  await (db || pool).query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value, ip)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, action, entityType, entityId, oldValue, newValue, ip]
  );
}

module.exports = { logAudit };