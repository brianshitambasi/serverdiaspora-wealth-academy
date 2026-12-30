/**
 * 404 handler — forwards to the error handler with status 404.
 */
const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Route ${req.originalUrl} not found`));
};

/**
 * Centralized error handler.
 * Normalizes Mongoose errors and hides stack traces in production.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let statusCode =
    res.statusCode && res.statusCode >= 400 ? res.statusCode : 500;
  let message = err.message || 'Internal server error';

  // Invalid ObjectId (Mongoose CastError)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 404;
    message = 'Resource not found';
  }

  // Duplicate key (unique index)
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value entered for ${field}`;
  }

  // Mongoose schema validation
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  }

  // Only log stacks for genuine server errors; 4xx are expected client errors
  if (statusCode >= 500) {
    console.error(err.stack || err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== 'production' &&
      statusCode >= 500 && { stack: err.stack })
  });
};

module.exports = { notFound, errorHandler };
