import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Tip } from '../src/models/Tip.js';
import { AuditLog } from '../src/models/AuditLog.js';

describe('Phase 6: Scam & Tips Board + Moderation', () => {
  let mongod;
  let app;
  let lowTrustToken;
  let highTrustToken;
  let modToken;
  let extraTokens = [];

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
    await Tip.deleteMany({});
    await AuditLog.deleteMany({});
    extraTokens = [];

    const r1 = await request(app).post('/api/auth/register').send({
      name: 'Low Trust',
      email: 'low@example.com',
      password: 'Password123!',
    });
    lowTrustToken = r1.body.accessToken;

    const r2 = await request(app).post('/api/auth/register').send({
      name: 'High Trust',
      email: 'high@example.com',
      password: 'Password123!',
    });
    highTrustToken = r2.body.accessToken;
    await User.updateOne({ email: 'high@example.com' }, { trustScore: 25 });

    const r3 = await request(app).post('/api/auth/register').send({
      name: 'Mod User',
      email: 'mod@example.com',
      password: 'Password123!',
    });
    modToken = r3.body.accessToken;
    await User.updateOne({ email: 'mod@example.com' }, { role: 'moderator' });

    for (let i = 0; i < 3; i++) {
      const r = await request(app).post('/api/auth/register').send({
        name: `Reporter ${i}`,
        email: `rep${i}@example.com`,
        password: 'Password123!',
      });
      extraTokens.push(r.body.accessToken);
    }
  });

  it('blocks phone numbers and links in pre-screen', async () => {
    const linkRes = await request(app)
      .post('/api/tips')
      .set('Authorization', `Bearer ${highTrustToken}`)
      .send({
        city: 'Bengaluru',
        type: 'tip',
        title: 'Check this link out',
        body: 'Visit https://spam.example.com for cheap flats',
      });
    assert.equal(linkRes.status, 400);
    assert.equal(linkRes.body.error.code, 'PRESCREEN_BLOCKED');

    const phoneRes = await request(app)
      .post('/api/tips')
      .set('Authorization', `Bearer ${highTrustToken}`)
      .send({
        city: 'Bengaluru',
        type: 'broker',
        title: 'Call this broker',
        body: 'Call 9876543210 for 1BHK in Indiranagar',
      });
    assert.equal(phoneRes.status, 400);
  });

  it('routes low-trust to pending, high-trust to approved, auto-hides on 3 reports, and supports moderation', async () => {
    const lowRes = await request(app)
      .post('/api/tips')
      .set('Authorization', `Bearer ${lowTrustToken}`)
      .send({
        city: 'Bengaluru',
        type: 'auto_fare',
        title: 'Always ask for meter near Majestic',
        body: 'Auto drivers near Majestic often quote flat rates; insist on meter.',
      });
    assert.equal(lowRes.status, 201);
    assert.equal(lowRes.body.tip.status, 'pending');

    const highRes = await request(app)
      .post('/api/tips')
      .set('Authorization', `Bearer ${highTrustToken}`)
      .send({
        city: 'Bengaluru',
        type: 'rental_scam',
        title: 'Never pay visiting fee before seeing flat',
        body: 'Fake listings ask for ₹2000 gate pass before showing the apartment.',
      });
    assert.equal(highRes.status, 201);
    assert.equal(highRes.body.tip.status, 'approved');
    const highTipId = highRes.body.tip._id;

    // 3 distinct reports auto-hide
    for (const t of extraTokens) {
      await request(app)
        .post(`/api/tips/${highTipId}/report`)
        .set('Authorization', `Bearer ${t}`)
        .send({ reason: 'Duplicate or misleading' });
    }
    const flagged = await Tip.findById(highTipId);
    assert.equal(flagged.status, 'flagged');

    // Moderator queue & approve
    const qRes = await request(app)
      .get('/api/tips/moderation/queue')
      .set('Authorization', `Bearer ${modToken}`);
    assert.equal(qRes.status, 200);
    assert.equal(qRes.body.queue.length, 2);

    const modRes = await request(app)
      .post(`/api/tips/${lowRes.body.tip._id}/moderate`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ action: 'approve', note: 'Verified helpful tip' });
    assert.equal(modRes.status, 200);
    assert.equal(modRes.body.tip.status, 'approved');
  });
});
