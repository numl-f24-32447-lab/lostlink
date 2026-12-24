const { Pool } = require('pg');
require('dotenv').config();

// On hosting (Render) we use DATABASE_URL. Locally we keep using the DB_* values from .env.
const config = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }
  : {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };

module.exports = new Pool(config);