const fs   = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../legacy-data');

const CUSTOMER_COLS = {
  CUST_ID:          [0,   4],
  CUST_NM_LAST:     [4,   20],
  CUST_NM_FIRST:    [24,  20],
  CUST_MIDDLE:      [44,  1],
  CUST_GENDER:      [46,  1],
  CUST_DOB:         [47,  8],
  CUST_ADDR_LINE1:  [55,  28],
  CUST_ADDR_CITY:   [83,  21],
  CUST_ADDR_REGION: [104, 5],
  CUST_ADDR_ZIP:    [109, 4],
  CUST_PHONE:       [113, 11],
  CUST_EMAIL:       [124, 30],
  CUST_STAT:        [154, 1],
  KYC_LVL:          [155, 1],
  RISK_RATING:      [156, 1],
  OPEN_DT:          [157, 8],
  LAST_UPD_DT:      [165, 8],
};

const ACCOUNT_COLS = {
  ACCT_NO:     [0,  10],
  CUST_ID:     [10, 4],
  ACCT_TYPE:   [14, 3],
  BAL_AVAIL:   [17, 12],
  BAL_LEDGER:  [29, 12],
  ACCT_STAT:   [41, 1],
  CURRENCY:    [42, 3],
  OPEN_DT:     [45, 8],
  LAST_TXN_DT: [53, 8],
};

// Fixed column positions — verified against actual .dat file
const TX_COLS = {
  TX_REF:       [0,  13],
  ACCT_NO:      [13, 10],
  TX_DT:        [23, 8],
  TX_TIME:      [31, 6],
  TX_TYPE:      [37, 3],
  TX_AMT:       [40, 12],
  TX_BAL_AFTER: [52, 12],
  TX_DESC:      [64, 28],
  TX_CHANNEL:   [92, 3],
  TX_STAT:      [96, 1],
};

const USER_COLS = {
  USERNAME: [0,  20],
  CUST_ID:  [20, 4],
  PASSWORD: [24, 20],
};

const readDatFile = (filename, colDefs) => {
  const filePath = path.join(DATA_DIR, filename);
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split('\n').filter(l => l.trim().length > 0);

  return lines.map(line => {
    const record = {};
    for (const [field, [start, len]] of Object.entries(colDefs)) {
      record[field] = line.substring(start, start + len).trimEnd();
    }
    return record;
  });
};

const fetchCustomer = (custId) => {
  const records = readDatFile('customers.dat', CUSTOMER_COLS);
  return records.find(r => r.CUST_ID === custId.toUpperCase()) || null;
};

const fetchAccounts = (custId) => {
  const records = readDatFile('accounts.dat', ACCOUNT_COLS);
  return records.filter(r => r.CUST_ID === custId.toUpperCase());
};

const fetchAccountByNumber = (accountNo) => {
  const records = readDatFile('accounts.dat', ACCOUNT_COLS);
  return records.find(r => r.ACCT_NO === accountNo) || null;
};

const fetchTransactions = (accountNo, options = {}) => {
  const records = readDatFile('transactions.dat', TX_COLS);
  let txs = records.filter(r => r.ACCT_NO === accountNo);

  if (options.fromDate) {
    const from = options.fromDate.replace(/-/g, '');
    txs = txs.filter(t => t.TX_DT >= from);
  }
  if (options.toDate) {
    const to = options.toDate.replace(/-/g, '');
    txs = txs.filter(t => t.TX_DT <= to);
  }

  txs.sort((a, b) => (b.TX_DT + b.TX_TIME).localeCompare(a.TX_DT + a.TX_TIME));

  const total  = txs.length;
  const offset = parseInt(options.offset) || 0;
  const limit  = parseInt(options.limit)  || 20;
  return { records: txs.slice(offset, offset + limit), total };
};

const fetchAuthRecord = (username) => {
  const records = readDatFile('users.dat', USER_COLS);
  const record  = records.find(r => r.USERNAME.trim() === username.toLowerCase().trim());
  if (!record) return null;
  return {
    custId:       record.CUST_ID.trim(),
    plainForDemo: record.PASSWORD.trim(),
  };
};

module.exports = {
  fetchCustomer,
  fetchAccounts,
  fetchAccountByNumber,
  fetchTransactions,
  fetchAuthRecord,
};

// ─── Write helpers ────────────────────────────────────────────────────────────

/**
 * Rewrites an entire .dat file with updated records.
 * @param {string} filename
 * @param {string[]} lines  array of fixed-width line strings
 */
const writeDatFile = (filename, lines) => {
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
};

/**
 * Reads raw lines from a .dat file.
 */
const readRawLines = (filename) => {
  const filePath = path.join(DATA_DIR, filename);
  return fs.readFileSync(filePath, 'utf8').split('\n').filter(l => l.trim().length > 0);
};

/**
 * Pads or truncates a string to exact length.
 */
const fixedWidth = (val, len) => {
  const s = String(val == null ? '' : val);
  if (s.length >= len) return s.slice(0, len);
  return s + ' '.repeat(len - s.length);
};

/**
 * Packs a decimal number into a zero-padded string (last 2 digits = cents).
 * e.g. 15250.80 → "000015250080"
 */
const packDecimal = (amount, len = 12) => {
  const cents = Math.round(parseFloat(amount) * 100);
  return String(cents).padStart(len, '0');
};

// ─── Update customer profile ──────────────────────────────────────────────────

/**
 * Updates phone, email, and address fields for a customer in customers.dat.
 */
const updateCustomerProfile = (custId, fields) => {
  const lines = readRawLines('customers.dat');
  const updated = lines.map(line => {
    if (line.substring(0, 4) !== custId.toUpperCase()) return line;

    let arr = line.split('');

    const set = (start, len, val) => {
      const padded = fixedWidth(val, len);
      for (let i = 0; i < len; i++) arr[start + i] = padded[i] || ' ';
    };

    if (fields.phone)  set(113, 11, fields.phone);
    if (fields.email)  set(124, 30, fields.email.toUpperCase());
    if (fields.addr1)  set(55,  28, fields.addr1.toUpperCase());
    if (fields.city)   set(83,  21, fields.city.toUpperCase());
    if (fields.region) set(104, 5,  fields.region.toUpperCase());
    if (fields.zip)    set(109, 4,  fields.zip);

    // Update LAST_UPD_DT
    const today = new Date().toISOString().slice(0,10).replace(/-/g,'');
    set(165, 8, today);

    return arr.join('');
  });

  writeDatFile('customers.dat', updated);
};

// ─── Update account balance ───────────────────────────────────────────────────

/**
 * Updates BAL_AVAIL and BAL_LEDGER for an account and sets LAST_TXN_DT to today.
 */
const updateAccountBalance = (accountNo, newBalance) => {
  const lines = readRawLines('accounts.dat');
  const today = new Date().toISOString().slice(0,10).replace(/-/g,'');

  const updated = lines.map(line => {
    if (line.substring(0, 10) !== accountNo) return line;
    let arr = line.split('');
    const set = (start, len, val) => {
      const padded = fixedWidth(val, len);
      for (let i = 0; i < len; i++) arr[start + i] = padded[i] || ' ';
    };
    const packed = packDecimal(newBalance, 12);
    set(17, 12, packed); // BAL_AVAIL
    set(29, 12, packed); // BAL_LEDGER
    set(53, 8,  today);  // LAST_TXN_DT
    return arr.join('');
  });

  writeDatFile('accounts.dat', updated);
};

// ─── Append a new transaction record ─────────────────────────────────────────

/**
 * Appends a new transaction line to transactions.dat.
 */
const appendTransaction = (txData) => {
  const today   = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const timeNow = new Date().toTimeString().slice(0,8).replace(/:/g,'');
  const ref     = txData.ref || ('TX' + today + String(Date.now()).slice(-6));

  // Build fixed-width line matching TX_COLS
  const line =
    fixedWidth(ref,             13) +  // TX_REF       [0,13]
    fixedWidth(txData.acctNo,   10) +  // ACCT_NO      [13,10]
    fixedWidth(today,            8) +  // TX_DT        [23,8]
    fixedWidth(timeNow,          6) +  // TX_TIME      [31,6]
    fixedWidth(txData.type,      3) +  // TX_TYPE      [37,3]
    packDecimal(txData.amount,  12) +  // TX_AMT       [40,12]
    packDecimal(txData.balAfter,12) +  // TX_BAL_AFTER [52,12]
    fixedWidth(txData.desc.toUpperCase(), 28) + // TX_DESC [64,28]
    fixedWidth(txData.channel || 'OLB', 3) +   // TX_CHANNEL [92,3]
    ' ' +                              // space        [95]
    'P';                               // TX_STAT      [96,1]

  const filePath = path.join(DATA_DIR, 'transactions.dat');
  fs.appendFileSync(filePath, '\n' + line, 'utf8');
  return ref;
};

// ─── Update password ──────────────────────────────────────────────────────────

const updatePassword = (username, newPassword) => {
  const lines = readRawLines('users.dat');
  const updated = lines.map(line => {
    const uname = line.substring(0, 20).trim();
    if (uname !== username.toLowerCase().trim()) return line;
    let arr = line.split('');
    const padded = fixedWidth(newPassword, 20);
    for (let i = 0; i < 20; i++) arr[24 + i] = padded[i] || ' ';
    return arr.join('');
  });
  writeDatFile('users.dat', updated);
};

module.exports = {
  fetchCustomer,
  fetchAccounts,
  fetchAccountByNumber,
  fetchTransactions,
  fetchAuthRecord,
  // write operations
  updateCustomerProfile,
  updateAccountBalance,
  appendTransaction,
  updatePassword,
  packDecimal,
};
