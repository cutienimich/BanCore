const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');

const adminAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: { message: 'Missing Authorization header' } });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    if (decoded.role !== 'admin') {
      return res.status(403).json({ success: false, error: { message: 'Admin access required' } });
    }
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: { message: 'Invalid or expired admin token' } });
  }
};

module.exports = adminAuth;