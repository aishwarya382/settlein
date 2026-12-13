import http from 'node:http';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioc } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { attachSocketServer } from '../src/services/socketServer.js';
import { User } from '../src/models/User.js';
import { BuddyRequest } from '../src/models/BuddyRequest.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';

describe('Phase 7: Buddy Matching & Socket.io Chat', () => {
  let mongod;
  let app;
  let httpServer;
  let port;
  let tokenA;
  let tokenB;
  let tokenC;
  let userBId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();
    httpServer = http.createServer(app);
    attachSocketServer(httpServer);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    port = httpServer.address().port;
  });

  after(async () => {
    httpServer.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await BuddyRequest.deleteMany({});
    await Conversation.deleteMany({});
    await Message.deleteMany({});

    const moveDate = '2026-12-15T00:00:00.000Z';
    const rA = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: 'a@example.com',
      password: 'Password123!',
      homeState: 'Maharashtra',
      currentCity: 'Bengaluru',
      preferredLanguage: 'en',
      moveDate,
    });
    tokenA = rA.body.accessToken;

    const rB = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'b@example.com',
      password: 'Password123!',
      homeState: 'Maharashtra',
      currentCity: 'Bengaluru',
      preferredLanguage: 'en',
      moveDate: '2026-12-20T00:00:00.000Z',
    });
    tokenB = rB.body.accessToken;
    userBId = rB.body.user.id;

    const rC = await request(app).post('/api/auth/register').send({
      name: 'User C',
      email: 'c@example.com',
      password: 'Password123!',
      homeState: 'Delhi',
      currentCity: 'Bengaluru',
      preferredLanguage: 'en',
      moveDate,
    });
    tokenC = rC.body.accessToken;

    await request(app)
      .patch('/api/buddies/profile')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ enabled: true, bio: 'Moving to Indiranagar' });
  });

  it('matches buddies by homeState, city, language, and move timing, and enforces Socket.io room auth', async () => {
    const matchRes = await request(app)
      .get('/api/buddies/matches')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.body.matches.length, 1);
    assert.equal(matchRes.body.matches[0]._id, userBId);

    const reqRes = await request(app)
      .post('/api/buddies/requests')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ toUserId: userBId, message: 'Hey! Same move!' });
    assert.equal(reqRes.status, 201);

    const accRes = await request(app)
      .post(`/api/buddies/requests/${reqRes.body.request._id}/respond`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ action: 'accept' });
    assert.equal(accRes.status, 200);
    const convId = accRes.body.conversation._id;

    const clientA = ioc(`http://localhost:${port}`, { auth: { token: tokenA } });
    const clientB = ioc(`http://localhost:${port}`, { auth: { token: tokenB } });
    const clientC = ioc(`http://localhost:${port}`, { auth: { token: tokenC } });

    await new Promise((r) => clientA.on('connect', r));
    await new Promise((r) => clientB.on('connect', r));
    await new Promise((r) => clientC.on('connect', r));

    const joinA = await new Promise((r) => clientA.emit('join', { conversationId: convId }, r));
    const joinB = await new Promise((r) => clientB.emit('join', { conversationId: convId }, r));
    const joinC = await new Promise((r) => clientC.emit('join', { conversationId: convId }, r));

    assert.equal(joinA.ok, true);
    assert.equal(joinB.ok, true);
    assert.equal(joinC.ok, false);
    assert.equal(joinC.error, 'FORBIDDEN');

    const receivedByB = new Promise((r) => clientB.once('message:new', r));
    const sendAck = await new Promise((r) =>
      clientA.emit('message:send', { conversationId: convId, body: 'Hello Buddy!' }, r)
    );
    assert.equal(sendAck.ok, true);

    const msg = await receivedByB;
    assert.equal(msg.body, 'Hello Buddy!');

    clientA.disconnect();
    clientB.disconnect();
    clientC.disconnect();
  });
});
