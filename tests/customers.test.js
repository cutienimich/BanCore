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

describe('GET /api/customers/:customerId', () => {
  it('returns a translated customer profile', async () => {
    const res = await request(app)
      .get('/api/customers/C001')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const d = res.body.data;
    expect(d.customerId).toBe('C001');
    expect(d.fullName).toBe('Juan Dela Cruz');
    expect(d.dateOfBirth).toBe('1985-03-12');
    expect(d.status).toBe('active');
    expect(d.contact.email).toBe('jdelacruz@email.com');
    expect(d.address.city).toBe('Quezon City');
  });

  it('returns 403 when accessing another customer', async () => {
    const res = await request(app)
      .get('/api/customers/C002')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(403);
  });

  it('returns 404 for non-existent customer', async () => {
    const res = await request(app)
      .get('/api/customers/C999')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(404);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/customers/C001');
    expect(res.statusCode).toBe(401);
  });
});
