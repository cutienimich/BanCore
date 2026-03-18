require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_in_prod',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  },

  log: {
    level: process.env.LOG_LEVEL || 'info',
  },

  // In production, replace this block with real DB connection config
  legacyDb: {
    host: process.env.LEGACY_DB_HOST || 'localhost',
    port: parseInt(process.env.LEGACY_DB_PORT) || 5432,
    database: process.env.LEGACY_DB_NAME || 'core_banking',
    user: process.env.LEGACY_DB_USER || 'legacy_user',
    password: process.env.LEGACY_DB_PASS || 'legacy_pass',
  },
};
