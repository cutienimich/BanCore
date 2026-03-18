/**
 * UBP Translators — maps UnionBank API responses to the wrapper's standard format.
 *
 * UnionBank sandbox returns clean JSON (unlike the legacy COBOL format),
 * but field names and structures still differ from our API contract.
 * These translators normalize them so routes return consistent responses.
 */

/**
 * UnionBank account object → wrapper standard
 * UBP shape: { id, name, currency, number, type, branch }
 */
const translateUBPAccount = (raw, balance = null) => ({
  accountNumber: raw.number || raw.id,
  accountName:   raw.name,
  type:          normalizeAccountType(raw.type),
  currency:      raw.currency || 'PHP',
  branch:        raw.branch || null,
  balance: balance ? {
    available: balance.availableBalance,
    current:   balance.currentBalance,
  } : null,
});

/**
 * UnionBank transaction object → wrapper standard
 * UBP shape: { id, date, description, amount, type: 'CR'|'DR', runningBalance }
 */
const translateUBPTransaction = (raw) => ({
  reference:     raw.id,
  date:          raw.date,
  datetime:      raw.date ? `${raw.date}T00:00:00+08:00` : null,
  type:          raw.type === 'CR' ? 'credit' : 'debit',
  amount:        Math.abs(raw.amount),
  currency:      'PHP',
  description:   (raw.description || '').trim(),
  balanceAfter:  raw.runningBalance,
  channel:       raw.channel || null,
  status:        'posted',
});

/**
 * UnionBank customer profile → wrapper standard
 * UBP shape: { id, firstName, lastName, email, mobileNumber }
 */
const translateUBPProfile = (raw) => ({
  customerId:   raw.id,
  firstName:    raw.firstName,
  lastName:     raw.lastName,
  fullName:     `${raw.firstName} ${raw.lastName}`,
  contact: {
    email: (raw.email || '').toLowerCase(),
    phone: raw.mobileNumber || raw.phone || null,
  },
  // Fields not returned by UBP /customers/v2/me are set to null
  dateOfBirth:  null,
  address:      null,
  status:       'active',
  kycLevel:     null,
  memberSince:  null,
});

// Normalize UBP account type strings to our standard values
const normalizeAccountType = (type = '') => {
  const t = type.toLowerCase();
  if (t.includes('saving'))   return 'savings';
  if (t.includes('check'))    return 'checking';
  if (t.includes('current'))  return 'checking';
  if (t.includes('loan'))     return 'loan';
  if (t.includes('time'))     return 'time_deposit';
  return type;
};

module.exports = {
  translateUBPAccount,
  translateUBPTransaction,
  translateUBPProfile,
};
