const jwt = require('jsonwebtoken');
const config = require('../config');
const { unauthorized } = require('../utils/response');
const logger = require('../utils/logger');

/**
 * Verifies the Authorization: Bearer <token> header.
 * On success, attaches decoded payload to req.user.
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized(res, 'Missing or malformed Authorization header');
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.user = decoded;
    logger.debug('Auth OK', { userId: decoded.customerId, requestId: req.requestId });
    next();
  } catch (err) {
    logger.warn('Auth failed', { error: err.message, requestId: req.requestId });
    if (err.name === 'TokenExpiredError') {
      return unauthorized(res, 'Token has expired');
    }
    return unauthorized(res, 'Invalid token');
  }
};

/**
 * Ensures the authenticated user can only access their own customer data.
 * Admins (role: 'admin') bypass this check.
 */
const authorizeCustomer = (req, res, next) => {
  const { customerId } = req.params;
  if (req.user.role === 'admin') return next();
  if (req.user.customerId !== customerId.toUpperCase()) {
    logger.warn('Authorization denied', {
      requestedId: customerId,
      tokenId: req.user.customerId,
      requestId: req.requestId,
    });
    return res.status(403).json({ success: false, error: { message: 'Access denied to this customer\'s data' } });
  }
  next();
};

module.exports = { authenticate, authorizeCustomer };
