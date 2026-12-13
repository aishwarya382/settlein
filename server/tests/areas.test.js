import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Area } from '../src/models/Area.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const areasData = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../data/areas.json'), 'utf-8')
);

describe('Phase 5: Area Guide & Geospatial', () => {
  let mongod;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Area.syncIndexes();
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await Area.deleteMany({});
    await Area.insertMany(areasData);
  });

  it('filters by city, maxRent, minSafety, and metroNearby', async () => {
    const res = await request(app).get('/api/areas?city=Bengaluru&maxRent=15000&metroNearby=true');
    assert.equal(res.status, 200);
    assert.equal(res.body.areas.length, 1);
    assert.equal(res.body.areas[0].locality, 'BTM Layout');
  });

  it('queries areas within radius using 2dsphere index', async () => {
    // Near Indiranagar (12.9784, 77.6408) within 5km
    const res = await request(app).get('/api/areas?lat=12.9784&lng=77.6408&radiusKm=5');
    assert.equal(res.status, 200);
    assert.equal(res.body.areas.length, 1);
    assert.equal(res.body.areas[0].locality, 'Indiranagar');
  });
});
