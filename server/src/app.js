const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/users.routes');
const caseRoutes = require('./modules/cases/cases.routes');
const publicRoutes = require('./modules/public/public.routes');
const sightingRoutes = require('./modules/sightings/sightings.routes');
const path = require('path');
const { input } = require('./config/runtime');
const notificationRoutes = require('./modules/notifications/notifications.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const reportRoutes = require('./modules/reports/reports.routes');
const organizationRoutes = require('./modules/organizations/organizations.routes');
const taskRoutes = require('./modules/tasks/tasks.routes');
const referralRoutes = require('./modules/referrals/referrals.routes');
const flagRoutes = require('./modules/flags/flags.routes');
const resolutionRoutes = require('./modules/resolution/resolution.routes');

require('dotenv').config();

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: input.clientUrl, credentials: true }));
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

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/sightings', sightingRoutes);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/api/notifications', notificationRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/flags', flagRoutes);
app.use('/api', resolutionRoutes);

app.use(notFound);
app.use(errorHandler);
module.exports = app;