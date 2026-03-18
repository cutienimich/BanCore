const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

describe('POST /api/auth/login', () => {
  it('returns a JWT on valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'juan.delacruz', password: 'Password123!' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.customerId).toBe('C001');
  });

  it('returns 401 on invalid password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'juan.delacruz', password: 'wrongpass' });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 on unknown username', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'anything' });

    expect(res.statusCode).toBe(401);
  });

  it('returns 400 on missing fields', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'juan.delacruz' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.details).toBeDefined();
  });
});
