const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // PostgreSQL errors
  if (err.code === '23505') { status = 409; message = 'A record with this value already exists'; }
  if (err.code === '23503') { status = 400; message = 'Related record does not exist'; }
  if (err.code === '23514') { status = 400; message = 'A value is outside the allowed range'; }
  if (err.code === 'LIMIT_FILE_SIZE') { status = 400; message = 'Image must be smaller than 5 MB'; }

  if (status === 500) console.error(err);

  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : message,
    data: null,
    errors: err.details || null,
  });
}

module.exports = { notFound, errorHandler };