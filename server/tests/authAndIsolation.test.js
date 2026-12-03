import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { Pharmacy } from '../models/Pharmacy.js';
import { User } from '../models/User.js';
import { createApp } from '../src/app.js';

jest.setTimeout(300000);

describe('Auth & Multi-Tenant Pharmacy Isolation API', () => {
  let replSet;
  let app;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-bytes-long';
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([Pharmacy.init(), User.init()]);
    app = createApp();
  }, 300000);

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Pharmacy.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  test('rejects unauthenticated and invalid-token requests to /api/settings with 401', async () => {
    const noTokenRes = await request(app).get('/api/settings');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .put('/api/settings')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .send({ nearExpiryDays: 45 });
    expect(badTokenRes.status).toBe(401);
  });

  test('register creates pharmacy and user atomically and rolls back on duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy Alpha',
      name: 'Alice',
      email: 'alice@alpha.test',
      password: 'password123',
      nearExpiryDays: 30,
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alice@alpha.test');
    expect(res.body.pharmacy.name).toBe('Pharmacy Alpha');
    expect(res.body.pharmacy.nearExpiryDays).toBe(30);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(decoded.userId).toBe(res.body.user.id);
    expect(decoded.pharmacyId).toBe(res.body.pharmacy.id);

    // Duplicate email must fail with 409 and roll back Pharmacy creation
    const dupRes = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy Duplicate',
      name: 'Other',
      email: 'alice@alpha.test',
      password: 'password123',
    });

    expect(dupRes.status).toBe(409);
    expect(await Pharmacy.countDocuments({})).toBe(1);
    expect(await User.countDocuments({})).toBe(1);
  });

  test('login validates credentials with bcrypt and returns generic 401 on failure', async () => {
    await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy Alpha',
      name: 'Alice',
      email: 'alice@alpha.test',
      password: 'password123',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'ALICE@alpha.test',
      password: 'password123',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
    expect(okRes.body.pharmacy.name).toBe('Pharmacy Alpha');

    const badPassRes = await request(app).post('/api/auth/login').send({
      email: 'alice@alpha.test',
      password: 'wrong-password',
    });
    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@alpha.test',
      password: 'password123',
    });

    expect(badPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(badPassRes.body.message).toBe(unknownEmailRes.body.message);
  });

  test('user from Pharmacy A cannot read or modify Pharmacy B settings', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy A',
      name: 'Alice',
      email: 'alice@a.test',
      password: 'password123',
      nearExpiryDays: 30,
    });
    const regB = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy B',
      name: 'Bob',
      email: 'bob@b.test',
      password: 'password123',
      nearExpiryDays: 90,
    });

    const tokenA = regA.body.token;
    const tokenB = regB.body.token;
    const pharmacyAId = regA.body.pharmacy.id;
    const pharmacyBId = regB.body.pharmacy.id;

    // Pharmacy A attempts to spoof Pharmacy B via query parameter on GET
    const getARes = await request(app)
      .get(`/api/settings?pharmacyId=${pharmacyBId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(getARes.status).toBe(200);
    expect(getARes.body.pharmacyId).toBe(pharmacyAId);
    expect(getARes.body.pharmacyName).toBe('Pharmacy A');
    expect(getARes.body.nearExpiryDays).toBe(30);

    // Pharmacy A attempts to overwrite Pharmacy B via body/query fields on PUT
    const putARes = await request(app)
      .put(`/api/settings?pharmacyId=${pharmacyBId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        pharmacyId: pharmacyBId,
        _id: pharmacyBId,
        nearExpiryDays: 45,
      });

    expect(putARes.status).toBe(200);
    expect(putARes.body.pharmacyId).toBe(pharmacyAId);
    expect(putARes.body.nearExpiryDays).toBe(45);

    // Verify Pharmacy B's settings remain completely unchanged
    const getBRes = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${tokenB}`);

    expect(getBRes.status).toBe(200);
    expect(getBRes.body.pharmacyId).toBe(pharmacyBId);
    expect(getBRes.body.pharmacyName).toBe('Pharmacy B');
    expect(getBRes.body.nearExpiryDays).toBe(90);
  });

  test('PUT /api/settings rejects invalid nearExpiryDays values with 400', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy Validation',
      name: 'Val',
      email: 'val@test.local',
      password: 'password123',
    });

    for (const invalidValue of [0, -5, 366, 30.5, '60']) {
      const res = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${reg.body.token}`)
        .send({ nearExpiryDays: invalidValue });
      expect(res.status).toBe(400);
      expect(res.body.fieldErrors.nearExpiryDays).toBeTruthy();
    }
  });
});
