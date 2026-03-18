const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

let token;

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: 'juan.delacruz', password: 'Password123!' });
  token = res.body.data.token;
});

describe('GET /api/customers/:customerId/accounts', () => {
  it('returns translated accounts list', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const { accounts, count } = res.body.data;
    expect(count).toBe(2);
    expect(accounts[0].type).toBe('savings');
    expect(accounts[0].currency).toBe('PHP');
    expect(accounts[0].balance.available).toBe(152500.80);
  });

  it('returns 403 when accessing another customer accounts', async () => {
    const res = await request(app)
      .get('/api/customers/C002/accounts')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(403);
  });
});

describe('GET /api/customers/:customerId/accounts/:accountNumber', () => {
  it('returns a single translated account', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts/0010001234')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    const d = res.body.data;
    expect(d.accountNumber).toBe('0010001234');
    expect(d.type).toBe('savings');
    expect(d.status).toBe('active');
  });

  it('returns 404 for a non-existent account', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts/9999999999')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(404);
  });
});

describe('GET /api/customers/:customerId/accounts/:accountNumber/transactions', () => {
  it('returns paginated transactions', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts/0010001234/transactions')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    const { transactions, pagination } = res.body.data;
    expect(Array.isArray(transactions)).toBe(true);
    expect(transactions[0]).toHaveProperty('reference');
    expect(transactions[0]).toHaveProperty('datetime');
    expect(transactions[0].type).toBe('deposit');
    expect(pagination).toHaveProperty('total');
    expect(pagination).toHaveProperty('hasMore');
  });

  it('filters transactions by date range', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts/0010001234/transactions?fromDate=2024-03-18&toDate=2024-03-18')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    const { transactions } = res.body.data;
    transactions.forEach(tx => expect(tx.date).toBe('2024-03-18'));
  });

  it('rejects invalid limit param', async () => {
    const res = await request(app)
      .get('/api/customers/C001/accounts/0010001234/transactions?limit=999')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(400);
  });
});
