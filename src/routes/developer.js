const express = require('express');
const router  = express.Router();
const { body, param } = require('express-validator');

const { generateKey, getAllKeys, getKeysByCustomer, revokeKey, validateKey } = require('../services/apiKeyAdapter');
const adapter    = require('../services/legacyAdapter');
const { translateCustomer, translateAccount, translateTransaction } = require('../services/translators');
const { authenticate } = require('../middleware/auth');
const apiKeyAuth = require('../middleware/apiKeyAuth');
const { validate } = require('../middleware/requestMiddleware');
const { success, error, notFound, badRequest } = require('../utils/response');
const logger     = require('../utils/logger');

// ── Key management (requires JWT — customer must be logged in) ────────────────

/** POST /api/developer/keys — generate a key tied to the logged-in customer */
router.post('/keys',
  authenticate,
  [
    body('appName').trim().notEmpty().withMessage('appName is required'),
    body('label').optional().trim(),
    validate,
  ],
  (req, res) => {
    const { appName, label } = req.body;
    const custId = req.user.customerId; // always tied to the logged-in customer

    const result = generateKey(appName, label || appName, custId);
    logger.info('[Developer] Key generated', { app: appName, custId, requestId: req.requestId });

    return success(res, {
      message:  'API key generated. This key can only access your own data.',
      key:      result.key,
      appId:    result.appId,
      appName:  result.appName,
      label:    result.label,
      boundTo:  custId,
      note:     'Store this key securely — it will not be shown again in full.',
    }, 201);
  }
);

/** GET /api/developer/keys — list only THIS customer's keys */
router.get('/keys', authenticate, (req, res) => {
  const custId = req.user.customerId;
  const keys   = getKeysByCustomer(custId).map(k => ({
    keyPreview: k.KEY.slice(0, 16) + '...',
    appId:      k.APP_ID,
    appName:    k.APP_NAME,
    label:      k.LABEL,
    boundTo:    k.CUST_ID,
    status:     k.STATUS === 'ACTIVE' ? 'active' : 'revoked',
    createdOn:  k.CREATED_DT
      ? `${k.CREATED_DT.slice(0,4)}-${k.CREATED_DT.slice(4,6)}-${k.CREATED_DT.slice(6,8)}`
      : null,
  }));
  return success(res, { keys, count: keys.length });
});

/** DELETE /api/developer/keys/:key — revoke only if owned by this customer */
router.delete('/keys/:key', authenticate,
  [param('key').notEmpty(), validate],
  (req, res) => {
    const custId = req.user.customerId;
    const ok = revokeKey(req.params.key, custId);
    if (!ok) return notFound(res, 'API key (or not yours to revoke)');
    return success(res, { message: 'API key revoked.' });
  }
);

/** GET /api/developer/validate — check if an API key is valid */
router.get('/validate', (req, res) => {
  const key = req.headers['x-api-key'];
  const rec = validateKey(key);
  if (!rec) {
    return res.status(401).json({ success: false, valid: false, error: { message: 'Invalid or missing API key' } });
  }
  return success(res, {
    valid:    true,
    appName:  rec.APP_NAME,
    appId:    rec.APP_ID,
    label:    rec.LABEL,
    boundTo:  rec.CUST_ID, // which customer this key belongs to
  });
});

// ── Public API endpoints (X-API-Key required) ─────────────────────────────────
// Key can only access data of the customer it was generated for.

router.get('/customers/:customerId', apiKeyAuth, async (req, res, next) => {
  const { customerId } = req.params;
  try {
    const raw = await adapter.fetchCustomer(customerId);
    if (!raw) return notFound(res, `Customer ${customerId}`);
    logger.info('[Public API] Customer fetched', { customerId, app: req.apiKey.APP_NAME, requestId: req.requestId });
    return success(res, {
      ...translateCustomer(raw),
      _meta: { source: 'BancSys Legacy Wrapper', app: req.apiKey.LABEL },
    });
  } catch (err) { next(err); }
});

router.get('/customers/:customerId/accounts', apiKeyAuth, async (req, res, next) => {
  const { customerId } = req.params;
  try {
    const rawList = await adapter.fetchAccounts(customerId);
    if (!rawList) return notFound(res, `Customer ${customerId}`);
    const accounts = rawList.map(translateAccount);
    return success(res, {
      customerId, accounts, count: accounts.length,
      _meta: { source: 'BancSys Legacy Wrapper', app: req.apiKey.LABEL },
    });
  } catch (err) { next(err); }
});

router.get('/customers/:customerId/transactions', apiKeyAuth, async (req, res, next) => {
  const { customerId } = req.params;
  try {
    const accts = await adapter.fetchAccounts(customerId);
    if (!accts || !accts.length) return notFound(res, `Accounts for ${customerId}`);
    const active = accts.find(a => a.ACCT_STAT === 'A') || accts[0];
    const result = await adapter.fetchTransactions(active.ACCT_NO, { limit: 10 });
    return success(res, {
      customerId,
      accountNumber: active.ACCT_NO,
      transactions:  result.records.map(translateTransaction),
      count:         result.records.length,
      _meta: { source: 'BancSys Legacy Wrapper', app: req.apiKey.LABEL },
    });
  } catch (err) { next(err); }
});

module.exports = router;