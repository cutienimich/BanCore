const express = require('express');
const router  = express.Router();

router.use('/auth',                           require('./auth'));
router.use('/auth',                           require('./callback'));
router.use('/customers',                      require('./customers'));
router.use('/customers',                      require('./profile'));
router.use('/customers/:customerId/accounts', require('./accounts'));
router.use('/customers/:customerId/accounts', require('./transactions'));
router.use('/audit',                          require('./audit'));
router.use('/developer',                      require('./developer'));
router.use('/public',                         require('./developer'));
router.use('/admin',                          require('./admin'));
 
router.get('/health', (req, res) => {
  res.json({
    status: 'ok', service: 'customer-data-wrapper',
    version: '1.0.0', mode: 'flat-file',
    timestamp: new Date().toISOString(),
  });
});
 
// Developer portal — API key management
router.use('/developer',                      require('./developer'));

// Public API — consumed by third-party apps using X-API-Key
router.use('/public',                         require('./developer'));

// Health check
router.get('/health', (req, res) => {
  res.json({
    status:    'ok',
    service:   'customer-data-wrapper',
    version:   '1.0.0',
    mode:      process.env.UBP_CLIENT_ID ? `ubp-${process.env.UBP_MODE}` : 'flat-file',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
