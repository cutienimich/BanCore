const fileAdapter = require('./fileAdapter');
const logger = require('../utils/logger');

const wrap = (fn, label) => async (...args) => {
  logger.debug(`[LegacyAdapter] ${label}`, args[0]);
  return fn(...args);
};

module.exports = {
  // reads
  fetchCustomer:        wrap(fileAdapter.fetchCustomer,        'fetchCustomer'),
  fetchAccounts:        wrap(fileAdapter.fetchAccounts,        'fetchAccounts'),
  fetchAccountByNumber: wrap(fileAdapter.fetchAccountByNumber, 'fetchAccountByNumber'),
  fetchTransactions:    wrap(fileAdapter.fetchTransactions,    'fetchTransactions'),
  fetchAuthRecord:      wrap(fileAdapter.fetchAuthRecord,      'fetchAuthRecord'),
  // writes
  updateCustomerProfile: wrap(fileAdapter.updateCustomerProfile, 'updateCustomerProfile'),
  updateAccountBalance:  wrap(fileAdapter.updateAccountBalance,  'updateAccountBalance'),
  appendTransaction:     wrap(fileAdapter.appendTransaction,     'appendTransaction'),
  updatePassword:        wrap(fileAdapter.updatePassword,        'updatePassword'),
};
