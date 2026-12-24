const { Pool } = require('pg');
const { db } = require('./runtime');

module.exports = new Pool({ connectionString: db.url });
