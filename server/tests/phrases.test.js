import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { PhraseCard } from '../src/models/PhraseCard.js';
import { UserPhraseProgress } from '../src/models/UserPhraseProgress.js';
import { User } from '../src/models/User.js';
import { computeNextReview } from '../src/routes/phrases.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const phrasesData = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../data/phrases.json'), 'utf-8')
);

describe('Phase 4: Survival Language Cards', () => {
  let mongod;
  let app;
  let token;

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
    await PhraseCard.deleteMany({});
    await UserPhraseProgress.deleteMany({});

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Learner',
      email: 'learner@example.com',
      password: 'Password123!',
    });
    token = reg.body.accessToken;
    await PhraseCard.insertMany(phrasesData);
  });

  it('seeds 50 Kannada and 50 Hindi phrases', () => {
    const knCount = phrasesData.filter((p) => p.language === 'kn').length;
    const hiCount = phrasesData.filter((p) => p.language === 'hi').length;
    assert.equal(knCount, 50);
    assert.equal(hiCount, 50);
  });

  it('computes spaced-repetition intervals and removes reviewed cards from due queue', async () => {
    const q1 = await request(app)
      .get('/api/phrases/queue?language=kn')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(q1.status, 200);
    assert.equal(q1.body.queue.length, 50);

    const cardId = q1.body.queue[0]._id;
    const rev = await request(app)
      .post(`/api/phrases/${cardId}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quality: 5 });
    assert.equal(rev.status, 200);
    assert.equal(rev.body.progress.intervalDays, 1);

    const q2 = await request(app)
      .get('/api/phrases/queue?language=kn')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(q2.body.queue.length, 49);

    const next = computeNextReview({ repetitions: 2, intervalDays: 6, easeFactor: 2.5 }, 5);
    assert.equal(next.repetitions, 3);
    assert.ok(next.intervalDays >= 15);
  });
});
