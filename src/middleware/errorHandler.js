const logger = require('../utils/logger');

/**
 * Global error handler — catches anything thrown/passed via next(err).
 * Must be registered LAST in Express middleware chain.
 */
const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || 'unknown';

  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    requestId,
    path: req.path,
    method: req.method,
  });

  // Don't leak internal details in production
  const isProd = process.env.NODE_ENV === 'production';
  const message = isProd && !err.isOperational
    ? 'Internal server error'
    : err.message;

  res.status(err.statusCode || 500).json({
    success: false,
    error: {
      message,
      ...(isProd ? {} : { stack: err.stack }),
    },
  });
};

/**
 * 404 catch-all — register before errorHandler.
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: { message: `Route not found: ${req.method} ${req.originalUrl}` },
  });
};

module.exports = { errorHandler, notFoundHandler };
