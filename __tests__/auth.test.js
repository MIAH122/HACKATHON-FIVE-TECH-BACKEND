const request = require('supertest');
const app = require('../app');
const { sequelize, User } = require('../models');

beforeAll(async () => {
  // Use in-memory sqlite for tests
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Auth routes', () => {
  test('registers a new user and returns token', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'a@test.com', password: 'secret', name: 'Alice' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.user.email).toBe('a@test.com');
  });

  test('login returns token for registered user', async () => {
    // ensure user exists
    await User.create({ email: 'b@test.com', passwordHash: '$2b$10$abcabcabcabcabcabcabcabcabcabcabc' }).catch(() => {});
    // Register with a real password
    await request(app).post('/api/auth/register').send({ email: 'c@test.com', password: 'pwd123', name: 'C' });

    const res = await request(app).post('/api/auth/login').send({ email: 'c@test.com', password: 'pwd123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
  });
});
