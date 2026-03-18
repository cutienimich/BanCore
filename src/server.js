const createApp = require('./app');
const config    = require('./config');
const logger    = require('./utils/logger');

// Create logs directory if it doesn't exist
const fs = require('fs');
if (!fs.existsSync('logs')) fs.mkdirSync('logs');

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info(`Customer Data Wrapper running on port ${config.port} [${config.nodeEnv}]`);
  logger.info(`Health check: http://localhost:${config.port}/api/health`);
});

// ── Graceful shutdown ────────────────────────────────────────────────────────
const shutdown = (signal) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  server.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });
  // Force exit if server hasn't closed in 10s
  setTimeout(() => {
    logger.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason });
  process.exit(1);
});

module.exports = server;
