import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { generateChecklist } from '../src/services/rulesEngine.js';
import { User } from '../src/models/User.js';
import { UserChecklist } from '../src/models/UserChecklist.js';

const MOVE_DATE = '2026-12-01T00:00:00.000Z';

describe('Phase 2: Rules Engine State-Pair Snapshots', () => {
  const statePairs = [
    {
      name: 'Maharashtra -> Karnataka (renter + vehicle + gas)',
      from: 'Maharashtra',
      to: 'Karnataka',
      facts: { isRenting: true, hasVehicle: true, needsGasConnection: true },
      expectedKeys: [
        'rental_agreement',
        'gas_connection',
        'aadhaar_address_update',
        'bank_kyc_update',
        'vehicle_registration_transfer',
        'driving_licence_address',
        'voter_id_transfer',
      ],
      vehicleDeadlineDays: 30,
    },
    {
      name: 'Delhi -> Telangana (renter + vehicle)',
      from: 'Delhi',
      to: 'Telangana',
      facts: { isRenting: true, hasVehicle: true, needsGasConnection: false },
      expectedKeys: [
        'rental_agreement',
        'aadhaar_address_update',
        'bank_kyc_update',
        'vehicle_registration_transfer',
        'driving_licence_address',
        'voter_id_transfer',
      ],
      vehicleDeadlineDays: 30,
    },
    {
      name: 'Tamil Nadu -> Maharashtra (renter, no vehicle)',
      from: 'Tamil Nadu',
      to: 'Maharashtra',
      facts: { isRenting: true, hasVehicle: false, needsGasConnection: false },
      expectedKeys: [
        'rental_agreement',
        'aadhaar_address_update',
        'bank_kyc_update',
        'voter_id_transfer',
      ],
    },
    {
      name: 'Karnataka -> Tamil Nadu (owner, vehicle, gas)',
      from: 'Karnataka',
      to: 'Tamil Nadu',
      facts: { isRenting: false, hasVehicle: true, needsGasConnection: true },
      expectedKeys: [
        'gas_connection',
        'aadhaar_address_update',
        'bank_kyc_update',
        'driving_licence_address',
        'vehicle_registration_transfer',
        'voter_id_transfer',
      ],
      vehicleDeadlineDays: 90,
    },
    {
      name: 'West Bengal -> Karnataka (renter, no vehicle, gas)',
      from: 'West Bengal',
      to: 'Karnataka',
      facts: { isRenting: true, hasVehicle: false, needsGasConnection: true },
      expectedKeys: [
        'rental_agreement',
        'gas_connection',
        'aadhaar_address_update',
        'bank_kyc_update',
        'voter_id_transfer',
      ],
    },
    {
      name: 'Gujarat -> Delhi (minimal facts)',
      from: 'Gujarat',
      to: 'Delhi',
      facts: { isRenting: false, hasVehicle: false, needsGasConnection: false },
      expectedKeys: ['aadhaar_address_update', 'bank_kyc_update', 'voter_id_transfer'],
    },
  ];

  for (const pair of statePairs) {
    it(`generates deterministic topological checklist for ${pair.name}`, () => {
      const { version, items } = generateChecklist(pair.from, pair.to, pair.facts, MOVE_DATE);
      assert.equal(version, '1.0.0');
      assert.deepEqual(
        items.map((i) => i.templateKey),
        pair.expectedKeys
      );

      // Verify topological ordering: every dependency appears earlier
      const seen = new Set();
      for (const item of items) {
        for (const dep of item.dependsOn) {
          if (pair.expectedKeys.includes(dep)) {
            assert.ok(seen.has(dep), `${item.templateKey} appeared before dependency ${dep}`);
          }
        }
        seen.add(item.templateKey);
      }

      if (pair.vehicleDeadlineDays) {
        const vehicleItem = items.find((i) => i.templateKey === 'vehicle_registration_transfer');
        const diffDays = Math.round(
          (vehicleItem.deadline.getTime() - new Date(MOVE_DATE).getTime()) / 86400000
        );
        assert.equal(diffDays, pair.vehicleDeadlineDays);
      }
    });
  }
});

describe('Phase 2: Checklist API Routes', () => {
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
    await UserChecklist.deleteMany({});
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Password123!',
    });
    token = reg.body.accessToken;
  });

  it('creates, fetches active, updates item, and regenerates checklist', async () => {
    const createRes = await request(app)
      .post('/api/checklists')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fromState: 'Maharashtra',
        toState: 'Karnataka',
        moveDate: MOVE_DATE,
        facts: { isRenting: true, hasVehicle: true, needsGasConnection: false },
      });

    assert.equal(createRes.status, 201);
    const id = createRes.body.checklist._id;
    assert.equal(createRes.body.checklist.items.length, 6);

    const activeRes = await request(app)
      .get('/api/checklists/active')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(activeRes.status, 200);
    assert.equal(activeRes.body.checklist._id, id);

    const patchRes = await request(app)
      .patch(`/api/checklists/${id}/items/rental_agreement`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'done', notes: 'Signed 11-month agreement' });
    assert.equal(patchRes.status, 200);
    const updatedItem = patchRes.body.checklist.items.find((i) => i.templateKey === 'rental_agreement');
    assert.equal(updatedItem.status, 'done');
    assert.equal(updatedItem.notes, 'Signed 11-month agreement');

    const regenRes = await request(app)
      .post(`/api/checklists/${id}/regenerate`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(regenRes.status, 200);
    const preserved = regenRes.body.checklist.items.find((i) => i.templateKey === 'rental_agreement');
    assert.equal(preserved.status, 'done');
  });
});
