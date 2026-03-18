/**
 * GET /api/auth/callback
 *
 * UnionBank redirects here after the user logs in and authorizes your app.
 * URL format: /api/auth/callback?code=xxx&state=xxx
 *
 * This route:
 *  1. Exchanges the code for tokens
 *  2. Fetches the customer profile
 *  3. Issues your app's own JWT (same as the rest of the system)
 */

const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');
const config  = require('../config');
const adapter = require('../services/legacyAdapter');
const { success, error } = require('../utils/response');
const logger  = require('../utils/logger');

router.get('/callback', async (req, res, next) => {
  const { code, state, error: ubpError } = req.query;

  // User denied authorization
  if (ubpError) {
    logger.warn('[UBP] OAuth2 denied by user', { error: ubpError });
    return error(res, 'Authorization was denied by the user', 400);
  }

  if (!code) {
    return error(res, 'Missing authorization code from UnionBank', 400);
  }

  try {
    // Step 1: Exchange code → tokens
    const tokenData = await adapter.exchangeCodeForToken(code);

    // Step 2: Fetch customer profile using the new access token
    const profile = await adapter.fetchCustomerProfile(tokenData.accessToken);
    const customerId = profile.id || profile.customerId;

    // Step 3: Store the UBP token mapped to our customer ID
    adapter.saveCustomerToken(customerId, tokenData);

    // Step 4: Issue our own JWT so the rest of the app works normally
    const appToken = jwt.sign(
      { customerId, firstName: profile.firstName, lastName: profile.lastName, role: 'customer' },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    logger.info('[UBP] OAuth2 login complete', { customerId, requestId: req.requestId });

    return success(res, {
      token:      appToken,
      tokenType:  'Bearer',
      expiresIn:  config.jwt.expiresIn,
      customerId,
      profile: {
        firstName: profile.firstName,
        lastName:  profile.lastName,
        email:     profile.email,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/ubp-login
 * Redirects the user to the UnionBank login page to begin OAuth2 flow.
 */
router.get('/ubp-login', (req, res) => {
  const state = Math.random().toString(36).slice(2);
  const url   = adapter.getAuthorizationUrl(state);

  if (adapter.DEMO_MODE) {
    return res.json({
      message: 'Demo mode — UBP credentials not configured. Set UBP_CLIENT_ID and UBP_CLIENT_SECRET in .env.',
      demoLoginEndpoint: 'POST /api/auth/login',
      ubpPortal: 'https://developer.unionbankph.com',
    });
  }

  logger.info('[UBP] Redirecting to UnionBank login', { state });
  return res.redirect(url);
});

module.exports = router;
