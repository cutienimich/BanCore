const { v4: uuidv4 } = require('uuid');
const { validationResult } = require('express-validator');
const { badRequest } = require('../utils/response');
const logger = require('../utils/logger');

// In-memory audit log (max 200 entries)
const auditLog = [];
const MAX_AUDIT = 200;

const attachRequestId = (req, res, next) => {
  req.requestId = uuidv4();
  res.setHeader('X-Request-Id', req.requestId);
  res.setHeader('X-Wrapper-Version', '1.0.0');
  res.setHeader('X-Legacy-Source', 'FLAT-FILE-DAT');
  next();
};

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.debug('Validation failed', { errors: errors.array(), requestId: req.requestId });
    return badRequest(res, 'Validation failed', errors.array());
  }
  next();
};

const requestLogger = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const entry = {
      timestamp:  new Date().toISOString(),
      level:      res.statusCode >= 400 ? 'warn' : 'info',
      method:     req.method,
      path:       req.originalUrl,
      status:     res.statusCode,
      duration:   ms + 'ms',
      requestId:  req.requestId,
      userId:     req.user?.customerId || null,
      ip:         req.ip,
    };
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`, {
      requestId: req.requestId,
      userId: req.user?.customerId,
    });
    // Push to in-memory audit log
    auditLog.unshift(entry);
    if (auditLog.length > MAX_AUDIT) auditLog.pop();
    // Attach to app so audit route can read it
    if (req.app) req.app.set('auditLog', auditLog);
  });
  next();
};

module.exports = { attachRequestId, validate, requestLogger };
