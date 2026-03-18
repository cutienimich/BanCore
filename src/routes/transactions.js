const express = require('express');
const router  = express.Router({ mergeParams: true });
const { body, param } = require('express-validator');

const adapter = require('../services/legacyAdapter');
const { translateTransaction } = require('../services/translators');
const { authenticate, authorizeCustomer } = require('../middleware/auth');
const { validate } = require('../middleware/requestMiddleware');
const { success, notFound, badRequest } = require('../utils/response');
const logger = require('../utils/logger');

const custValidator = param('customerId').trim().notEmpty().matches(/^C\d{3,}$/i);
const acctValidator = param('accountNumber').trim().notEmpty();

// ─── POST /deposit ────────────────────────────────────────────────────────────
router.post(
  '/:accountNumber/deposit',
  authenticate,
  [
    custValidator, acctValidator,
    body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
    body('description').optional().isString().trim(),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId, accountNumber } = req.params;
    const { amount, description } = req.body;
    try {
      const account = await adapter.fetchAccountByNumber(accountNumber);
      if (!account || account.CUST_ID !== customerId.toUpperCase())
        return notFound(res, `Account ${accountNumber}`);
      if (account.ACCT_STAT !== 'A')
        return badRequest(res, 'Account is not active');

      const currentBal = parseInt(account.BAL_AVAIL) / 100;
      const newBal     = parseFloat((currentBal + parseFloat(amount)).toFixed(2));

      await adapter.updateAccountBalance(accountNumber, newBal);
      const ref = await adapter.appendTransaction({
        ref:      'TX' + Date.now(),
        acctNo:   accountNumber,
        type:     'DEP',
        amount,
        balAfter: newBal,
        desc:     description || 'DEPOSIT',
        channel:  'OLB',
      });

      logger.info('Deposit completed', { accountNumber, amount, ref, requestId: req.requestId });
      return success(res, {
        reference:  ref,
        type:       'deposit',
        amount:     parseFloat(amount),
        balanceBefore: currentBal,
        balanceAfter:  newBal,
        currency:   'PHP',
        message:    'Deposit successful',
      }, 201);
    } catch (err) { next(err); }
  }
);

// ─── POST /withdraw ───────────────────────────────────────────────────────────
router.post(
  '/:accountNumber/withdraw',
  authenticate,
  [
    custValidator, acctValidator,
    body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
    body('description').optional().isString().trim(),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId, accountNumber } = req.params;
    const { amount, description } = req.body;
    try {
      const account = await adapter.fetchAccountByNumber(accountNumber);
      if (!account || account.CUST_ID !== customerId.toUpperCase())
        return notFound(res, `Account ${accountNumber}`);
      if (account.ACCT_STAT !== 'A')
        return badRequest(res, 'Account is not active');

      const currentBal = parseInt(account.BAL_AVAIL) / 100;
      if (parseFloat(amount) > currentBal)
        return badRequest(res, 'Insufficient balance');

      const newBal = parseFloat((currentBal - parseFloat(amount)).toFixed(2));

      await adapter.updateAccountBalance(accountNumber, newBal);
      const ref = await adapter.appendTransaction({
        ref:      'TX' + Date.now(),
        acctNo:   accountNumber,
        type:     'WDR',
        amount,
        balAfter: newBal,
        desc:     description || 'WITHDRAWAL',
        channel:  'OLB',
      });

      logger.info('Withdrawal completed', { accountNumber, amount, ref, requestId: req.requestId });
      return success(res, {
        reference:     ref,
        type:          'withdrawal',
        amount:        parseFloat(amount),
        balanceBefore: currentBal,
        balanceAfter:  newBal,
        currency:      'PHP',
        message:       'Withdrawal successful',
      }, 201);
    } catch (err) { next(err); }
  }
);

// ─── POST /transfer ───────────────────────────────────────────────────────────
router.post(
  '/:accountNumber/transfer',
  authenticate,
  [
    custValidator, acctValidator,
    body('toAccountNumber').trim().notEmpty().withMessage('toAccountNumber is required'),
    body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
    body('description').optional().isString().trim(),
    validate,
  ],
  authorizeCustomer,
  async (req, res, next) => {
    const { customerId, accountNumber } = req.params;
    const { toAccountNumber, amount, description } = req.body;

    if (accountNumber === toAccountNumber)
      return badRequest(res, 'Cannot transfer to the same account');

    try {
      const fromAcct = await adapter.fetchAccountByNumber(accountNumber);
      if (!fromAcct || fromAcct.CUST_ID !== customerId.toUpperCase())
        return notFound(res, `Account ${accountNumber}`);
      if (fromAcct.ACCT_STAT !== 'A')
        return badRequest(res, 'Source account is not active');

      const toAcct = await adapter.fetchAccountByNumber(toAccountNumber);
      if (!toAcct)
        return notFound(res, `Destination account ${toAccountNumber}`);
      if (toAcct.ACCT_STAT !== 'A')
        return badRequest(res, 'Destination account is not active');

      const fromBal = parseInt(fromAcct.BAL_AVAIL) / 100;
      const toBal   = parseInt(toAcct.BAL_AVAIL)   / 100;
      const amt     = parseFloat(amount);

      if (amt > fromBal) return badRequest(res, 'Insufficient balance');

      const newFromBal = parseFloat((fromBal - amt).toFixed(2));
      const newToBal   = parseFloat((toBal   + amt).toFixed(2));
      const timestamp  = Date.now();

      await adapter.updateAccountBalance(accountNumber,   newFromBal);
      await adapter.updateAccountBalance(toAccountNumber, newToBal);

      const refOut = await adapter.appendTransaction({
        ref: 'TX' + timestamp + 'O', acctNo: accountNumber,
        type: 'TRF', amount: amt, balAfter: newFromBal,
        desc: description || ('TRANSFER TO ' + toAccountNumber), channel: 'OLB',
      });
      const refIn = await adapter.appendTransaction({
        ref: 'TX' + timestamp + 'I', acctNo: toAccountNumber,
        type: 'DEP', amount: amt, balAfter: newToBal,
        desc: description || ('TRANSFER FROM ' + accountNumber), channel: 'OLB',
      });

      logger.info('Transfer completed', { accountNumber, toAccountNumber, amount: amt, requestId: req.requestId });
      return success(res, {
        referenceOut:       refOut,
        referenceIn:        refIn,
        type:               'transfer',
        fromAccount:        accountNumber,
        toAccount:          toAccountNumber,
        amount:             amt,
        fromBalanceBefore:  fromBal,
        fromBalanceAfter:   newFromBal,
        currency:           'PHP',
        message:            'Transfer successful',
      }, 201);
    } catch (err) { next(err); }
  }
);

module.exports = router;
