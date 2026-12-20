const pool = require('../config/db');

async function notify(db, userId, title, message, link = null) {
  await (db || pool).query(
    `INSERT INTO notifications (user_id, title, message, link) VALUES ($1, $2, $3, $4)`,
    [userId, title, message, link]
  );
}

module.exports = { notify };