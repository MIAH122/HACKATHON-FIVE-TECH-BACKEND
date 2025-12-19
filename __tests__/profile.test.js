const request = require('supertest');
const fs = require('fs');
const path = require('path');
const app = require('../app');
const { sequelize, User } = require('../models');

beforeAll(async () => {
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Profile photo upload', () => {
  test('upload photo updates user profilePhoto', async () => {
    // register user
    const reg = await request(app).post('/api/auth/register').send({ email: 'p@test.com', password: 'pwd123', name: 'P' });
    expect(reg.body.success).toBe(true);
    const token = reg.body.data.token;

    const imgPath = path.join(__dirname, 'fixtures', 'test-image.png');
    const res = await request(app)
      .post('/api/profile/me/photo')
      .set('Authorization', `Bearer ${token}`)
      .attach('photo', imgPath);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('profilePhoto');

    const user = await User.findOne({ where: { email: 'p@test.com' } });
    expect(user.profilePhoto).toBeTruthy();
  });

  test('update name and bio via PUT /api/profile/me', async () => {
    const reg = await request(app).post('/api/auth/register').send({ email: 'u@test.com', password: 'pwd123', name: 'U' });
    const token = reg.body.data.token;

    const res = await request(app)
      .put('/api/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', bio: 'New bio' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Updated Name');
    expect(res.body.data.bio).toBe('New bio');

    const user = await User.findOne({ where: { email: 'u@test.com' } });
    expect(user.name).toBe('Updated Name');
    expect(user.bio).toBe('New bio');
  });
});
