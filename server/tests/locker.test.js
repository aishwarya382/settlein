import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { encryptBuffer, decryptBuffer } from '../src/services/cryptoService.js';
import { runExpiryReminderSweep } from '../src/services/expiryReminderJob.js';
import { User } from '../src/models/User.js';
import { DocumentRecord } from '../src/models/DocumentRecord.js';
import { AuditLog } from '../src/models/AuditLog.js';

describe('Phase 3: Envelope Encryption', () => {
  it('performs encrypt/decrypt round-trip', () => {
    const plaintext = Buffer.from('Aadhaar-PDF-Secret-Content');
    const { ciphertext, crypto } = encryptBuffer(plaintext, 1);
    assert.notEqual(ciphertext.toString(), plaintext.toString());
    const decrypted = decryptBuffer(ciphertext, crypto);
    assert.deepEqual(decrypted, plaintext);
  });

  it('detects tampering in ciphertext or authTag', () => {
    const plaintext = Buffer.from('PAN-Card-Secret-Content');
    const { ciphertext, crypto } = encryptBuffer(plaintext, 1);

    const tamperedCiphertext = Buffer.from(ciphertext);
    tamperedCiphertext[0] ^= 0xff;
    assert.throws(() => decryptBuffer(tamperedCiphertext, crypto));

    const tamperedMeta = { ...crypto, authTag: '00'.repeat(16) };
    assert.throws(() => decryptBuffer(ciphertext, tamperedMeta));
  });
});

describe('Phase 3: Document Locker API & Access Control', () => {
  let mongod;
  let app;
  let tmpDir;
  let ownerToken;
  let otherToken;

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'settlein-locker-'));
    process.env.LOCKER_STORAGE_DIR = tmpDir;
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await DocumentRecord.deleteMany({});
    await AuditLog.deleteMany({});

    const r1 = await request(app).post('/api/auth/register').send({
      name: 'Owner User',
      email: 'owner@example.com',
      password: 'Password123!',
    });
    ownerToken = r1.body.accessToken;

    const r2 = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@example.com',
      password: 'Password123!',
    });
    otherToken = r2.body.accessToken;
  });

  it('uploads, enforces MIME allowlist, requires re-auth for Aadhaar, blocks non-owner, and logs audit', async () => {
    const badMime = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('label', 'Script')
      .field('type', 'other')
      .attach('file', Buffer.from('console.log(1)'), {
        filename: 'bad.js',
        contentType: 'application/javascript',
      });
    assert.equal(badMime.status, 400);

    const uploadRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('label', 'My Aadhaar')
      .field('type', 'aadhaar')
      .attach('file', Buffer.from('%PDF-1.4 secret'), {
        filename: 'aadhaar.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(uploadRes.status, 201);
    const docId = uploadRes.body.document.id;

    // Non-owner blocked
    const nonOwner = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${otherToken}`)
      .set('x-reauth-password', 'Password123!');
    assert.equal(nonOwner.status, 403);

    // Owner without re-auth blocked for Aadhaar
    const noReauth = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(noReauth.status, 403);

    // Owner with re-auth succeeds
    const okDownload = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-reauth-password', 'Password123!');
    assert.equal(okDownload.status, 200);
    assert.equal(okDownload.body.toString(), '%PDF-1.4 secret');

    const delRes = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(delRes.status, 200);

    const logs = await AuditLog.find({ targetId: docId }).sort({ createdAt: 1 });
    assert.deepEqual(
      logs.map((l) => l.action),
      ['document.upload', 'document.download', 'document.delete']
    );
  });

  it('sends expiry reminder at 7 days before expiry', async () => {
    const in5Days = new Date(Date.now() + 5 * 86400000).toISOString();
    await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('label', 'Rental Agreement')
      .field('type', 'rental_agreement')
      .field('expiresAt', in5Days)
      .attach('file', Buffer.from('%PDF-1.4 lease'), {
        filename: 'lease.pdf',
        contentType: 'application/pdf',
      });

    const sent = [];
    const mockTransporter = {
      sendMail: async (mail) => {
        sent.push(mail);
      },
    };
    const count = await runExpiryReminderSweep(mockTransporter);
    assert.equal(count, 1);
    assert.equal(sent.length, 1);
    assert.match(sent[0].subject, /Rental Agreement/);
  });
});
