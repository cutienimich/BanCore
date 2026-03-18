const express = require('express');
const router = express.Router();
const { param } = require('express-validator');

const adapter = require('../services/legacyAdapter');
const { translateCustomer } = require('../services/translators');
const { authenticate, authorizeCustomer } = require('../middleware/auth');
const { validate } = require('../middleware/requestMiddleware');
const { success, notFound } = require('../utils/response');
const logger = require('../utils/logger');

const customerIdValidator = param('customerId')
  .trim()
  .notEmpty()
  .matches(/^C\d{3,}$/i)
  .withMessage('customerId must be in format C001');

/**
 * GET /api/customers/:customerId
 * Returns full customer profile.
 */
router.get(
  '/:customerId',
  authenticate,
  [customerIdValidator, validate],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId } = req.params;
    try {
      const raw = await adapter.fetchCustomer(customerId);
      if (!raw) return notFound(res, `Customer ${customerId}`);

      logger.info('Customer profile fetched', { customerId, requestId: req.requestId });
      return success(res, translateCustomer(raw));
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
