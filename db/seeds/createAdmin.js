const bcrypt = require('../../server/node_modules/bcryptjs');
const pool = require('../../server/src/config/db');

async function run() {
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@12345', 10);
  const role = await pool.query("SELECT id FROM roles WHERE name = 'admin'");
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role_id, verification_status)
     VALUES ('System Admin', 'admin@lostlink.com', $1, $2, 'verified')
     ON CONFLICT (email) DO NOTHING`,
    [hash, role.rows[0].id]
  );
  console.log('Admin ready: admin@lostlink.com');
  await pool.end();
}
run();