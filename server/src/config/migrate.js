const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');
require('dotenv').config();

// Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD; an existing account is left alone
async function createAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role_id, verification_status)
     SELECT 'System Admin', $1, $2, id, 'verified' FROM roles WHERE name = 'admin'
     ON CONFLICT (email) DO NOTHING`,
    [ADMIN_EMAIL.toLowerCase(), hash]);
}

async function migrate() {
  const dir = path.join(__dirname, '../../../db/migrations');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      run_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`);

  const done = (await pool.query('SELECT filename FROM schema_migrations'))
    .rows.map((r) => r.filename);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  for (const file of files) {
    if (done.includes(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`Ran: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Failed: ${file}\n${err.message}`);
      process.exit(1);
    } finally {
      client.release();
    }
  }
  await createAdmin();
  console.log('Migrations complete.');
  await pool.end();
}

migrate();