const express = require('express');
const router  = express.Router();
const { param, body } = require('express-validator');

const adapter = require('../services/legacyAdapter');
const { translateCustomer } = require('../services/translators');
const { authenticate, authorizeCustomer } = require('../middleware/auth');
const { validate } = require('../middleware/requestMiddleware');
const { success, notFound, badRequest, unauthorized } = require('../utils/response');
const logger = require('../utils/logger');

// ─── PATCH /customers/:customerId/profile ────────────────────────────────────
router.patch(
  '/:customerId/profile',
  authenticate,
  [
    param('customerId').trim().matches(/^C\d{3,}$/i),
    body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
    body('email').optional().isEmail().withMessage('Invalid email address'),
    body('addr1').optional().isString().trim(),
    body('city').optional().isString().trim(),
    body('region').optional().isString().trim(),
    body('zip').optional().isString().trim(),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId } = req.params;
    const fields = req.body;

    if (!Object.keys(fields).length)
      return badRequest(res, 'No fields to update');

    try {
      const existing = await adapter.fetchCustomer(customerId);
      if (!existing) return notFound(res, `Customer ${customerId}`);

      await adapter.updateCustomerProfile(customerId, fields);

      const updated = await adapter.fetchCustomer(customerId);
      logger.info('Profile updated', { customerId, fields: Object.keys(fields), requestId: req.requestId });
      return success(res, {
        message: 'Profile updated successfully',
        customer: translateCustomer(updated),
      });
    } catch (err) { next(err); }
  }
);

// ─── POST /customers/:customerId/change-password ─────────────────────────────
router.post(
  '/:customerId/change-password',
  authenticate,
  [
    param('customerId').trim().matches(/^C\d{3,}$/i),
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId } = req.params;
    const { currentPassword, newPassword } = req.body;

    try {
      // Find username by customerId
      const users = ['juan.delacruz','maria.santos','jose.reyes','ana.garcia','carlo.mendoza'];
      let matchedUsername = null;

      for (const uname of users) {
        const record = await adapter.fetchAuthRecord(uname);
        if (record && record.custId === customerId.toUpperCase()) {
          matchedUsername = uname;
          // Verify current password
          if (record.plainForDemo !== currentPassword) {
            return unauthorized(res, 'Current password is incorrect');
          }
          break;
        }
      }

      if (!matchedUsername)
        return notFound(res, `User for customer ${customerId}`);

      await adapter.updatePassword(matchedUsername, newPassword);
      logger.info('Password changed', { customerId, requestId: req.requestId });
      return success(res, { message: 'Password changed successfully' });
    } catch (err) { next(err); }
  }
);

module.exports = router;
