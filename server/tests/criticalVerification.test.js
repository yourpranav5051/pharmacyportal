import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { Batch } from '../models/Batch.js';
import { Medicine } from '../models/Medicine.js';
import { Pharmacy } from '../models/Pharmacy.js';
import { User } from '../models/User.js';
import { createApp } from '../src/app.js';
import { getTodayDateString } from '../utils/stockCalculator.js';

dayjs.extend(utc);
jest.setTimeout(60000);

function dateOffset(days) {
  const todayStr = getTodayDateString('Asia/Kolkata');
  return dayjs.utc(todayStr, 'YYYY-MM-DD', true).add(days, 'day').format('YYYY-MM-DD');
}

describe('Critical Verification Suite', () => {
  let replSet;
  let app;
  let token1;
  let token2;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-bytes-long';
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([Pharmacy.init(), User.init(), Medicine.init(), Batch.init()]);
    app = createApp();
  });

  beforeEach(async () => {
    await Promise.all([
      Batch.deleteMany({}),
      Medicine.deleteMany({}),
      User.deleteMany({}),
      Pharmacy.deleteMany({}),
    ]);

    const reg1 = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy 1',
      name: 'User 1',
      email: 'p1@medstock.test',
      password: 'password123',
      nearExpiryDays: 30,
    });
    const reg2 = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy 2',
      name: 'User 2',
      email: 'p2@medstock.test',
      password: 'password123',
      nearExpiryDays: 30,
    });
    token1 = reg1.body.token;
    token2 = reg2.body.token;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  test('1. Expired batches are excluded from sellableStock and trigger low-stock alerts', async () => {
    const med = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Cetirizine',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 20,
      });

    // 50 expired yesterday + 15 valid -> total physical 65, but sellableStock must be 15 <= 20
    await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'EXP-1', quantity: 50, expiryDate: dateOffset(-1) });
    await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'OK-1', quantity: 15, expiryDate: dateOffset(90) });

    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token1}`);

    expect(dash.status).toBe(200);
    expect(dash.body.counts.expiredBatchesCount).toBe(1);
    expect(dash.body.counts.lowStockMedicinesCount).toBe(1);
    expect(dash.body.lowStockMedicines[0]).toMatchObject({
      id: med.body.id,
      sellableStock: 15,
      isLowStock: true,
    });
  });

  test('2. Changing nearExpiryDays from 30 to 60 flips a 45-day batch from OK to NEAR EXPIRY on Dashboard', async () => {
    const med = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Vitamin D3',
        strength: '1000IU',
        form: 'Capsule',
        unit: 'capsules',
        lowStockThreshold: 5,
      });

    await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'VD-45', quantity: 20, expiryDate: dateOffset(45) });

    // With nearExpiryDays = 30, 45d batch is OK (not in nearExpiryBatches)
    const dashBefore = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token1}`);
    expect(dashBefore.body.nearExpiryDays).toBe(30);
    expect(dashBefore.body.nearExpiryBatches).toHaveLength(0);

    // Update settings to 60
    const settingsRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token1}`)
      .send({ nearExpiryDays: 60 });
    expect(settingsRes.status).toBe(200);

    // Now 45d batch appears as NEAR EXPIRY on Dashboard
    const dashAfter = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token1}`);
    expect(dashAfter.body.nearExpiryDays).toBe(60);
    expect(dashAfter.body.nearExpiryBatches).toHaveLength(1);
    expect(dashAfter.body.nearExpiryBatches[0]).toMatchObject({
      batchNumber: 'VD-45',
      status: 'NEAR EXPIRY',
      daysLeft: 45,
    });
  });

  test('3. Reducing a 10-unit batch by 11 is rejected and leaves quantity at 10', async () => {
    const med = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Azithromycin',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 5,
      });

    const batch = await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'AZ-10', quantity: 10, expiryDate: dateOffset(90) });

    const reduceRes = await request(app)
      .patch(`/api/batches/${batch.body.id}/stock`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ action: 'reduce', amount: 11 });

    expect(reduceRes.status).toBe(409);
    expect(reduceRes.body.message).toMatch(/insufficient stock/i);

    const check = await Batch.findById(batch.body.id);
    expect(check.quantity).toBe(10);
  });

  test('4. Pharmacy 1 fetching or modifying Pharmacy 2 medicine ID returns 404', async () => {
    const med2 = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token2}`)
      .send({
        name: 'Omeprazole',
        strength: '20mg',
        form: 'Capsule',
        unit: 'capsules',
        lowStockThreshold: 10,
      });

    const getRes = await request(app)
      .get(`/api/medicines/${med2.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`);
    expect(getRes.status).toBe(404);

    const putRes = await request(app)
      .put(`/api/medicines/${med2.body.id}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Tampered',
        strength: '20mg',
        form: 'Capsule',
        unit: 'capsules',
        lowStockThreshold: 10,
      });
    expect(putRes.status).toBe(404);

    const postBatchRes = await request(app)
      .post(`/api/medicines/${med2.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'HACK-1', quantity: 5, expiryDate: dateOffset(30) });
    expect(postBatchRes.status).toBe(404);
  });

  test('5. Handles XSS text safely and rejects negative numbers and duplicate batch numbers', async () => {
    const xssName = '<script>alert(1)</script>';
    const med = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: xssName,
        strength: '100mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 5,
      });
    expect(med.status).toBe(201);
    expect(med.body.name).toBe(xssName);

    const negMed = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Valid Med',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: -5,
      });
    expect(negMed.status).toBe(400);
    expect(negMed.body.fieldErrors.lowStockThreshold).toBeTruthy();

    const negBatch = await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'B-1', quantity: -2, expiryDate: dateOffset(30) });
    expect(negBatch.status).toBe(400);
    expect(negBatch.body.fieldErrors.quantity).toBeTruthy();

    await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'DUP-1', quantity: 10, expiryDate: dateOffset(30) });

    const dupBatch = await request(app)
      .post(`/api/medicines/${med.body.id}/batches`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ batchNumber: 'DUP-1', quantity: 5, expiryDate: dateOffset(60) });
    expect(dupBatch.status).toBe(400);
    expect(dupBatch.body.message).toMatch(/already exists/i);
  });
});
