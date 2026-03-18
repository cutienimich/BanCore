const express = require('express');
const router = express.Router({ mergeParams: true });
const { param, query } = require('express-validator');

const adapter = require('../services/legacyAdapter');
const { translateAccount, translateTransaction } = require('../services/translators');
const { authenticate, authorizeCustomer } = require('../middleware/auth');
const { validate } = require('../middleware/requestMiddleware');
const { success, notFound, badRequest } = require('../utils/response');
const logger = require('../utils/logger');

const customerIdValidator = param('customerId')
  .trim().notEmpty().matches(/^C\d{3,}$/i).withMessage('Invalid customerId');

/**
 * GET /api/customers/:customerId/accounts
 * Returns all accounts for a customer.
 */
router.get(
  '/',
  authenticate,
  [customerIdValidator, validate],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId } = req.params;
    try {
      const rawList = await adapter.fetchAccounts(customerId);
      if (rawList === null) return notFound(res, `Customer ${customerId}`);

      const accounts = rawList.map(translateAccount);
      logger.info('Accounts fetched', { customerId, count: accounts.length, requestId: req.requestId });

      return success(res, { customerId, accounts, count: accounts.length });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/customers/:customerId/accounts/:accountNumber
 * Returns a single account.
 */
router.get(
  '/:accountNumber',
  authenticate,
  [
    customerIdValidator,
    param('accountNumber').trim().notEmpty().withMessage('accountNumber is required'),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { accountNumber, customerId } = req.params;
    try {
      const raw = await adapter.fetchAccountByNumber(accountNumber);
      if (!raw) return notFound(res, `Account ${accountNumber}`);
      // Ensure the account belongs to the requesting customer
      if (raw.CUST_ID !== customerId.toUpperCase()) {
        return notFound(res, `Account ${accountNumber}`);
      }
      logger.info('Account fetched', { accountNumber, requestId: req.requestId });
      return success(res, translateAccount(raw));
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/customers/:customerId/accounts/:accountNumber/transactions
 * Returns paginated transactions for an account.
 *
 * Query params:
 *   limit     (default 20, max 100)
 *   offset    (default 0)
 *   fromDate  YYYY-MM-DD
 *   toDate    YYYY-MM-DD
 */
router.get(
  '/:accountNumber/transactions',
  authenticate,
  [
    customerIdValidator,
    param('accountNumber').trim().notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1–100'),
    query('offset').optional().isInt({ min: 0 }).withMessage('offset must be >= 0'),
    query('fromDate').optional().isDate().withMessage('fromDate must be YYYY-MM-DD'),
    query('toDate').optional().isDate().withMessage('toDate must be YYYY-MM-DD'),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { accountNumber, customerId } = req.params;
    const { limit = 20, offset = 0, fromDate, toDate } = req.query;

    try {
      // Verify account ownership
      const account = await adapter.fetchAccountByNumber(accountNumber);
      if (!account || account.CUST_ID !== customerId.toUpperCase()) {
        return notFound(res, `Account ${accountNumber}`);
      }

      const result = await adapter.fetchTransactions(accountNumber, { limit, offset, fromDate, toDate });
      if (result === null) return notFound(res, `Account ${accountNumber}`);

      const transactions = result.records.map(translateTransaction);
      logger.info('Transactions fetched', { accountNumber, count: transactions.length, requestId: req.requestId });

      return success(res, {
        accountNumber,
        transactions,
        pagination: {
          total: result.total,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + parseInt(limit) < result.total,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
