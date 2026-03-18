const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const config = require('../config');
const adapter = require('../services/legacyAdapter');
const { validate } = require('../middleware/requestMiddleware');
const { success, unauthorized, badRequest } = require('../utils/response');
const logger = require('../utils/logger');

/**
 * POST /api/auth/login
 * Authenticates a user against the legacy credential store.
 * Returns a JWT on success.
 */
router.post(
  '/login',
  [
    body('username').trim().notEmpty().withMessage('Username is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validate,
  ],
  async (req, res, next) => {
    const { username, password } = req.body;

    try {
      // 1. Look up credentials in legacy system
      const authRecord = await adapter.fetchAuthRecord(username);
      if (!authRecord) {
        // Generic message — don't reveal whether the user exists
        return unauthorized(res, 'Invalid username or password');
      }

      // 2. Verify password
      // NOTE: In demo mode we compare plaintext since bcrypt hashes are fake.
      // In production, use: await bcrypt.compare(password, authRecord.passwordHash)
      const passwordMatch = password === authRecord.plainForDemo;
      if (!passwordMatch) {
        logger.warn('Failed login attempt', { username, requestId: req.requestId });
        return unauthorized(res, 'Invalid username or password');
      }

      // 3. Sign JWT
      const payload = {
        customerId: authRecord.custId,
        username,
        role: 'customer',
      };
      const token = jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

      logger.info('Login successful', { customerId: authRecord.custId, requestId: req.requestId });

      return success(res, {
        token,
        tokenType: 'Bearer',
        expiresIn: config.jwt.expiresIn,
        customerId: authRecord.custId,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/auth/logout
 * Stateless JWT: instruct the client to discard the token.
 * For token blacklisting, implement a Redis store here.
 */
router.post('/logout', (req, res) => {
  return success(res, { message: 'Logged out successfully. Please discard your token.' });
});

module.exports = router;
