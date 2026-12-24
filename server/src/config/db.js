const { Pool } = require('pg');
require('dotenv').config();

// On hosting we use DATABASE_URL. Locally we keep using the DB_* values from .env.
// Railway's private network needs no TLS; other hosted databases usually do.
const config = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'false' || process.env.DATABASE_URL.includes('.railway.internal')
        ? false : { rejectUnauthorized: false } }
  : {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };

module.exports = new Pool(config);