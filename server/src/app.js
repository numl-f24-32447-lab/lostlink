const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./config/db');
require('dotenv').config();

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS time');
    res.json({
      success: true,
      message: 'Lost Link API is running',
      data: { dbTime: result.rows[0].time },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, message: 'Database connection failed', data: null });
  }
});

module.exports = app;