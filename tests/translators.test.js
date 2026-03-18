const {
  translateCustomer,
  translateAccount,
  translateTransaction,
  _helpers,
} = require('../src/services/translators');

const { toTitleCase, parseDate, parseTime, parsePacked } = _helpers;

// ─── Helper unit tests ────────────────────────────────────────────────────────

describe('toTitleCase', () => {
  it('converts ALLCAPS to Title Case', () => {
    expect(toTitleCase('DELA CRUZ')).toBe('Dela Cruz');
    expect(toTitleCase('QUEZON CITY')).toBe('Quezon City');
  });
  it('handles empty string', () => expect(toTitleCase('')).toBe(''));
});

describe('parseDate', () => {
  it('converts YYYYMMDD to YYYY-MM-DD', () => {
    expect(parseDate('19850312')).toBe('1985-03-12');
    expect(parseDate('20240101')).toBe('2024-01-01');
  });
  it('returns null on invalid input', () => expect(parseDate('')).toBeNull());
});

describe('parseTime', () => {
  it('converts HHMMSS to HH:MM:SS', () => {
    expect(parseTime('093012')).toBe('09:30:12');
  });
});

describe('parsePacked', () => {
  it('converts packed decimal string to float', () => {
    expect(parsePacked('000015250080')).toBe(152500.80);
    expect(parsePacked('000000500000')).toBe(5000.00);
    expect(parsePacked('000000000000')).toBe(0);
  });
});

// ─── Customer translation ─────────────────────────────────────────────────────

describe('translateCustomer', () => {
  const raw = {
    CUST_ID: 'C001', CUST_NM_LAST: 'DELA CRUZ', CUST_NM_FIRST: 'JUAN', CUST_MIDDLE: 'P',
    CUST_DOB: '19850312', CUST_GENDER: 'M', CUST_ADDR_LINE1: '123 RIZAL STREET',
    CUST_ADDR_CITY: 'QUEZON CITY', CUST_ADDR_REGION: 'NCR', CUST_ADDR_ZIP: '1100',
    CUST_ADDR_COUNTRY: 'PH', CUST_PHONE: '09171234567', CUST_EMAIL: 'JDELACRUZ@EMAIL.COM',
    CUST_STAT: 'A', KYC_LVL: '3', RISK_RATING: 'L', OPEN_DT: '20100601', LAST_UPD_DT: '20231101',
  };

  const result = translateCustomer(raw);

  it('maps names correctly', () => {
    expect(result.fullName).toBe('Juan Dela Cruz');
    expect(result.firstName).toBe('Juan');
    expect(result.lastName).toBe('Dela Cruz');
  });
  it('translates status', () => expect(result.status).toBe('active'));
  it('translates gender', () => expect(result.gender).toBe('male'));
  it('translates kycLevel to integer', () => expect(result.kycLevel).toBe(3));
  it('normalizes email to lowercase', () => expect(result.contact.email).toBe('jdelacruz@email.com'));
  it('formats dates', () => expect(result.dateOfBirth).toBe('1985-03-12'));
  it('formats address city', () => expect(result.address.city).toBe('Quezon City'));
  it('maps risk rating', () => expect(result.riskRating).toBe('low'));
});

// ─── Account translation ──────────────────────────────────────────────────────

describe('translateAccount', () => {
  const raw = {
    ACCT_NO: '0010001234', CUST_ID: 'C001', ACCT_TYPE: 'SAV',
    BAL_AVAIL: '000015250080', BAL_LEDGER: '000015250080',
    ACCT_STAT: 'A', CURRENCY: 'PHP', OPEN_DT: '20100601', LAST_TXN_DT: '20240318',
  };

  const result = translateAccount(raw);

  it('maps account type', () => expect(result.type).toBe('savings'));
  it('parses available balance', () => expect(result.balance.available).toBe(152500.80));
  it('parses ledger balance', () => expect(result.balance.ledger).toBe(152500.80));
  it('maps status', () => expect(result.status).toBe('active'));
});

// ─── Transaction translation ──────────────────────────────────────────────────

describe('translateTransaction', () => {
  const raw = {
    TX_REF: 'TX20240318001', ACCT_NO: '0010001234', TX_DT: '20240318', TX_TIME: '093012',
    TX_TYPE: 'DEP', TX_AMT: '000000500000', TX_BAL_AFTER: '000015250080',
    TX_DESC: 'PAYROLL DEPOSIT             ', TX_CHANNEL: 'AHB', TX_STAT: 'P',
  };

  const result = translateTransaction(raw);

  it('maps transaction type', () => expect(result.type).toBe('deposit'));
  it('parses amount', () => expect(result.amount).toBe(5000.00));
  it('trims description', () => expect(result.description).toBe('PAYROLL DEPOSIT'));
  it('maps channel', () => expect(result.channel).toBe('automated_clearing'));
  it('builds datetime string', () => expect(result.datetime).toBe('2024-03-18T09:30:12+08:00'));
  it('maps status to posted', () => expect(result.status).toBe('posted'));
});
