/**
 * Translators — convert raw legacy records into clean modern JSON.
 *
 * Each function takes a raw legacy object and returns a normalized one.
 * All business logic for field mapping lives here.
 */

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** 'DELA CRUZ' → 'Dela Cruz' */
const toTitleCase = (str = '') =>
  str.trim().replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

/** '20240318' → '2024-03-18' */
const parseDate = (d = '') =>
  d.length === 8 ? `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}` : null;

/** '093012' → '09:30:12' */
const parseTime = (t = '') =>
  t.length === 6 ? `${t.slice(0,2)}:${t.slice(2,4)}:${t.slice(4,6)}` : null;

/** '000015250080' → 152500.80 (last 2 digits = cents) */
const parsePacked = (val = '') => parseInt(val || '0', 10) / 100;

const STATUS_MAP   = { A: 'active', I: 'inactive', C: 'closed', F: 'frozen' };
const ACCT_TYPE    = { SAV: 'savings', CHK: 'checking', LON: 'loan', TD: 'time_deposit' };
const TX_TYPE      = { DEP: 'deposit', WDR: 'withdrawal', TRF: 'transfer', INT: 'interest', CHG: 'charge', REV: 'reversal' };
const TX_CHANNEL   = { ATM: 'atm', OLB: 'online_banking', AHB: 'automated_clearing', BRN: 'branch', POS: 'point_of_sale' };
const RISK_MAP     = { L: 'low', M: 'medium', H: 'high' };

// ─── Customer Translator ──────────────────────────────────────────────────────

const translateCustomer = (raw) => ({
  customerId:   raw.CUST_ID,
  firstName:    toTitleCase(raw.CUST_NM_FIRST),
  lastName:     toTitleCase(raw.CUST_NM_LAST),
  middleInitial: raw.CUST_MIDDLE || null,
  fullName:     `${toTitleCase(raw.CUST_NM_FIRST)} ${toTitleCase(raw.CUST_NM_LAST)}`,
  dateOfBirth:  parseDate(raw.CUST_DOB),
  gender:       raw.CUST_GENDER === 'M' ? 'male' : raw.CUST_GENDER === 'F' ? 'female' : 'unspecified',
  contact: {
    phone: raw.CUST_PHONE,
    email: (raw.CUST_EMAIL || '').toLowerCase(),
  },
  address: {
    line1:   toTitleCase(raw.CUST_ADDR_LINE1),
    city:    toTitleCase(raw.CUST_ADDR_CITY),
    region:  raw.CUST_ADDR_REGION,
    zip:     raw.CUST_ADDR_ZIP,
    country: raw.CUST_ADDR_COUNTRY,
  },
  status:       STATUS_MAP[raw.CUST_STAT] || raw.CUST_STAT,
  kycLevel:     parseInt(raw.KYC_LVL, 10),
  riskRating:   RISK_MAP[raw.RISK_RATING] || 'unknown',
  memberSince:  parseDate(raw.OPEN_DT),
  lastUpdated:  parseDate(raw.LAST_UPD_DT),
});

// ─── Account Translator ───────────────────────────────────────────────────────

const translateAccount = (raw) => ({
  accountNumber:    raw.ACCT_NO,
  customerId:       raw.CUST_ID,
  type:             ACCT_TYPE[raw.ACCT_TYPE] || raw.ACCT_TYPE,
  currency:         raw.CURRENCY || 'PHP',
  balance: {
    available: parsePacked(raw.BAL_AVAIL),
    ledger:    parsePacked(raw.BAL_LEDGER),
  },
  status:           STATUS_MAP[raw.ACCT_STAT] || raw.ACCT_STAT,
  openedOn:         parseDate(raw.OPEN_DT),
  lastTransactionOn: parseDate(raw.LAST_TXN_DT),
});

// ─── Transaction Translator ───────────────────────────────────────────────────

const translateTransaction = (raw) => ({
  reference:    raw.TX_REF,
  accountNumber: raw.ACCT_NO,
  date:         parseDate(raw.TX_DT),
  time:         parseTime(raw.TX_TIME),
  datetime:     raw.TX_DT && raw.TX_TIME
    ? `${parseDate(raw.TX_DT)}T${parseTime(raw.TX_TIME)}+08:00`
    : null,
  type:         TX_TYPE[raw.TX_TYPE] || raw.TX_TYPE,
  amount:       parsePacked(raw.TX_AMT),
  currency:     'PHP',
  balanceAfter: parsePacked(raw.TX_BAL_AFTER),
  description:  (raw.TX_DESC || '').trim(),
  channel:      TX_CHANNEL[raw.TX_CHANNEL] || raw.TX_CHANNEL,
  status:       raw.TX_STAT === 'P' ? 'posted' : raw.TX_STAT === 'P' ? 'pending' : raw.TX_STAT,
});

module.exports = {
  translateCustomer,
  translateAccount,
  translateTransaction,
  // expose helpers for testing
  _helpers: { toTitleCase, parseDate, parseTime, parsePacked },
};
