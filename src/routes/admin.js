const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');
const { body, param } = require('express-validator');

const adminAdapter  = require('../services/adminAdapter');
const fileAdapter   = require('../services/fileAdapter');
const { getAllKeys }= require('../services/apiKeyAdapter');
const { translateCustomer, translateAccount } = require('../services/translators');
const adminAuth     = require('../middleware/adminAuth');
const { validate }  = require('../middleware/requestMiddleware');
const { success, notFound, unauthorized, badRequest } = require('../utils/response');
const config        = require('../config');
const logger        = require('../utils/logger');
const fs            = require('fs');
const path          = require('path');

const DATA_DIR = path.join(__dirname, '../../legacy-data');

// ── Admin login ───────────────────────────────────────────────────────────────

router.post('/login',
  [
    body('username').trim().notEmpty().withMessage('Username required'),
    body('password').notEmpty().withMessage('Password required'),
    validate,
  ],
  async (req, res) => {
    const { username, password } = req.body;
    const record = adminAdapter.fetchAdminRecord(username);

    if (!record || record.PASSWORD.trim() !== password) {
      logger.warn('[Admin] Failed login', { username });
      return unauthorized(res, 'Invalid admin credentials');
    }

    const token = jwt.sign(
      { adminId: record.ADMIN_ID, username: record.USERNAME, fullName: record.FULL_NAME, role: 'admin' },
      config.jwt.secret,
      { expiresIn: '2h' }
    );

    logger.info('[Admin] Login', { username, requestId: req.requestId });
    return success(res, { token, tokenType: 'Bearer', expiresIn: '2h', fullName: record.FULL_NAME });
  }
);

// ── Dashboard stats ───────────────────────────────────────────────────────────

router.get('/stats', adminAuth, (req, res) => {
  try {
    const customers = fileAdapter.fetchAllCustomers();
    const accounts  = fileAdapter.fetchAllAccounts();
    const txns      = fileAdapter.fetchAllTransactions();
    const keys      = getAllKeys();

    const totalBalance = accounts.reduce((s, a) => s + parseInt(a.BAL_AVAIL || '0') / 100, 0);
    const activeCustomers = customers.filter(c => c.CUST_STAT === 'A').length;
    const activeAccounts  = accounts.filter(a => a.ACCT_STAT === 'A').length;
    const activeKeys      = keys.filter(k => k.STATUS === 'ACTIVE').length;

    return success(res, {
      totalCustomers: customers.length,
      activeCustomers,
      totalAccounts:  accounts.length,
      activeAccounts,
      totalTransactions: txns.length,
      totalBalance,
      activeApiKeys: activeKeys,
    });
  } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
});

// ── All customers ─────────────────────────────────────────────────────────────

router.get('/customers', adminAuth, (req, res) => {
  try {
    const customers = fileAdapter.fetchAllCustomers().map(translateCustomer);
    return success(res, { customers, count: customers.length });
  } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
});

// ── Add new customer ──────────────────────────────────────────────────────────

router.post('/customers',
  adminAuth,
  [
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
    body('dateOfBirth').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('YYYY-MM-DD'),
    body('gender').isIn(['male','female']),
    body('phone').trim().notEmpty(),
    body('email').isEmail(),
    body('city').trim().notEmpty(),
    body('username').trim().notEmpty(),
    body('password').isLength({ min: 8 }),
    validate,
  ],
  (req, res) => {
    try {
      const result = fileAdapter.addCustomer(req.body);
      logger.info('[Admin] Customer added', { custId: result.custId, admin: req.admin.username });
      return success(res, {
        message:    'Customer added to legacy system successfully.',
        customerId: result.custId,
        username:   result.username,
      }, 201);
    } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
  }
);

// ── Activate / Deactivate customer ────────────────────────────────────────────

router.patch('/customers/:customerId/status',
  adminAuth,
  [
    param('customerId').matches(/^C\d{3,}$/i),
    body('status').isIn(['active','inactive']),
    validate,
  ],
  (req, res) => {
    try {
      const ok = fileAdapter.updateCustomerStatus(req.params.customerId, req.body.status);
      if (!ok) return notFound(res, `Customer ${req.params.customerId}`);
      logger.info('[Admin] Customer status updated', { customerId: req.params.customerId, status: req.body.status });
      return success(res, { message: `Customer ${req.params.customerId} is now ${req.body.status}.` });
    } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
  }
);

// ── All accounts ──────────────────────────────────────────────────────────────

router.get('/accounts', adminAuth, (req, res) => {
  try {
    const accounts = fileAdapter.fetchAllAccounts().map(translateAccount);
    return success(res, { accounts, count: accounts.length });
  } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
});

// ── All API keys ──────────────────────────────────────────────────────────────

router.get('/keys', adminAuth, (req, res) => {
  try {
    const keys = getAllKeys().map(k => ({
      keyPreview: k.KEY.slice(0, 20) + '...',
      appId:      k.APP_ID,
      appName:    k.APP_NAME,
      label:      k.LABEL,
      boundTo:    k.CUST_ID,
      status:     k.STATUS === 'ACTIVE' ? 'active' : 'revoked',
      createdOn:  k.CREATED_DT ? `${k.CREATED_DT.slice(0,4)}-${k.CREATED_DT.slice(4,6)}-${k.CREATED_DT.slice(6,8)}` : null,
    }));
    return success(res, { keys, count: keys.length });
  } catch (err) { res.status(500).json({ success: false, error: { message: err.message } }); }
});

module.exports = router;