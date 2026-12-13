import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';

let mongod;
let app;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
});

describe('Phase 1: Auth & RBAC', () => {
  const sampleUser = {
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'Password123!',
    homeState: 'Maharashtra',
    currentState: 'Karnataka',
    currentCity: 'Bengaluru',
    preferredLanguage: 'en',
  };

  it('registers a user, returns tokens, and rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send(sampleUser);
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'aarav@example.com');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.ok(res.body.accessToken);
    assert.ok(res.body.refreshToken);

    const dup = await request(app).post('/api/auth/register').send(sampleUser);
    assert.equal(dup.status, 409);
  });

  it('validates request bodies with zod', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('logs in, refreshes token, accesses /me, and logs out', async () => {
    await request(app).post('/api/auth/register').send(sampleUser);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: sampleUser.email,
      password: sampleUser.password,
    });
    assert.equal(loginRes.status, 200);
    const { accessToken, refreshToken } = loginRes.body;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.homeState, 'Maharashtra');

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken });
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.accessToken);
    assert.notEqual(refreshRes.body.refreshToken, refreshToken);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: refreshRes.body.refreshToken });
    assert.equal(logoutRes.status, 200);

    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken });
    assert.equal(reuseRes.status, 401);
  });

  it('rejects wrong password and allows login with different email case', async () => {
    await request(app).post('/api/auth/register').send(sampleUser);

    const wrongPwd = await request(app).post('/api/auth/login').send({
      email: sampleUser.email,
      password: 'WrongPassword123!',
    });
    assert.equal(wrongPwd.status, 401);
    assert.equal(wrongPwd.body.error.message, 'Invalid email or password');

    const upperCaseLogin = await request(app).post('/api/auth/login').send({
      email: 'AARAV@EXAMPLE.COM',
      password: sampleUser.password,
    });
    assert.equal(upperCaseLogin.status, 200);
    assert.equal(upperCaseLogin.body.user.email, 'aarav@example.com');
  });

  it('enforces RBAC on protected role routes', async () => {
    const regRes = await request(app).post('/api/auth/register').send(sampleUser);
    const token = regRes.body.accessToken;

    const forbidden = await request(app)
      .get('/api/auth/admin-check')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(forbidden.status, 403);

    await User.updateOne({ email: sampleUser.email }, { role: 'moderator' });
    const allowed = await request(app)
      .get('/api/auth/admin-check')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body.role, 'moderator');
  });
});
