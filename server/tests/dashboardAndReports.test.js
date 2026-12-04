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

describe('Dashboard & Reports Protected API', () => {
  let replSet;
  let app;
  let tokenA;
  let tokenB;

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

    const regA = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy A',
      name: 'Alice',
      email: 'alice@dash.test',
      password: 'password123',
      nearExpiryDays: 30,
    });
    const regB = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy B',
      name: 'Bob',
      email: 'bob@dash.test',
      password: 'password123',
      nearExpiryDays: 60,
    });

    tokenA = regA.body.token;
    tokenB = regB.body.token;

    // Pharmacy A medicines
    const para = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Paracetamol',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 70,
      });

    const amox = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Amoxicillin',
        strength: '250mg',
        form: 'Capsule',
        unit: 'capsules',
        lowStockThreshold: 30,
      });

    const ibu = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Ibuprofen',
        strength: '400mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 20,
      });

    // Paracetamol batches: expired (15), near-expiry +25d (40), OK +35d (60) -> sellable = 100 > 70
    await request(app)
      .post(`/api/medicines/${para.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-EXP', quantity: 15, expiryDate: dateOffset(-1) });
    await request(app)
      .post(`/api/medicines/${para.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-NEAR', quantity: 40, expiryDate: dateOffset(25) });
    await request(app)
      .post(`/api/medicines/${para.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-OK', quantity: 60, expiryDate: dateOffset(35) });

    // Amoxicillin batch: near-expiry +10d (10) -> sellable = 10 <= 30 (low stock)
    await request(app)
      .post(`/api/medicines/${amox.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'A-NEAR', quantity: 10, expiryDate: dateOffset(10) });

    // Ibuprofen batch: qty 0 expired -> EMPTY (excluded from expired alerts, sellable = 0 <= 20)
    await request(app)
      .post(`/api/medicines/${ibu.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'I-EMPTY', quantity: 0, expiryDate: dateOffset(-5) });

    // Pharmacy B data (must never appear in Pharmacy A dashboard or reports)
    const cetB = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Cetirizine',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 10,
      });
    await request(app)
      .post(`/api/medicines/${cetB.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ batchNumber: 'B-EXP', quantity: 20, expiryDate: dateOffset(-2) });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  test('requires authentication on dashboard and reports routes', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/reports/inventory')).status).toBe(401);
    expect((await request(app).get('/api/reports/expiry')).status).toBe(401);
  });

  test('GET /api/dashboard returns accurate counts and lists excluding EMPTY batches and other tenants', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.nearExpiryDays).toBe(30);
    expect(res.body.counts).toEqual({
      expiredBatchesCount: 1,
      nearExpiryBatchesCount: 2,
      lowStockMedicinesCount: 2,
      totalMedicinesCount: 3,
    });

    expect(res.body.expiredBatches).toHaveLength(1);
    expect(res.body.expiredBatches[0]).toMatchObject({
      medicineName: 'Paracetamol',
      batchNumber: 'P-EXP',
      quantity: 15,
      status: 'EXPIRED',
    });

    // Sorted soonest expiry first: Amoxicillin (+10d) before Paracetamol (+25d)
    expect(res.body.nearExpiryBatches.map((b) => b.batchNumber)).toEqual(['A-NEAR', 'P-NEAR']);

    // Low stock: Amoxicillin (10 <= 30) and Ibuprofen (0 <= 20), NOT Paracetamol (100 > 70)
    expect(res.body.lowStockMedicines.map((m) => m.name)).toEqual(['Amoxicillin', 'Ibuprofen']);
  });

  test('updating nearExpiryDays dynamically updates dashboard and expiry report', async () => {
    await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ nearExpiryDays: 60 });

    const dashRes = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.counts.nearExpiryBatchesCount).toBe(3);
    expect(dashRes.body.nearExpiryBatches.map((b) => b.batchNumber)).toEqual([
      'A-NEAR',
      'P-NEAR',
      'P-OK',
    ]);

    const expiryReportRes = await request(app)
      .get('/api/reports/expiry')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(expiryReportRes.status).toBe(200);
    expect(expiryReportRes.body.expiredCount).toBe(dashRes.body.counts.expiredBatchesCount);
    expect(expiryReportRes.body.nearExpiryCount).toBe(dashRes.body.counts.nearExpiryBatchesCount);
    expect(expiryReportRes.body.batches.map((b) => b.batchNumber)).toEqual([
      'P-EXP',
      'A-NEAR',
      'P-NEAR',
      'P-OK',
    ]);
  });

  test('GET /api/reports/inventory returns all pharmacy medicines with active non-zero batches and statuses', async () => {
    const res = await request(app)
      .get('/api/reports/inventory')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.totalMedicinesCount).toBe(3);
    expect(res.body.medicines.map((m) => m.name)).toEqual([
      'Amoxicillin',
      'Ibuprofen',
      'Paracetamol',
    ]);

    const ibu = res.body.medicines.find((m) => m.name === 'Ibuprofen');
    expect(ibu.batches).toEqual([]); // qty 0 batch excluded from active batches

    const para = res.body.medicines.find((m) => m.name === 'Paracetamol');
    expect(para.batches.map((b) => [b.batchNumber, b.status])).toEqual([
      ['P-EXP', 'EXPIRED'],
      ['P-NEAR', 'NEAR EXPIRY'],
      ['P-OK', 'OK'],
    ]);
  });

  test('GET /api/reports/expiry returns only non-zero EXPIRED and NEAR EXPIRY batches for caller pharmacy', async () => {
    const resB = await request(app)
      .get('/api/reports/expiry')
      .set('Authorization', `Bearer ${tokenB}`);

    expect(resB.status).toBe(200);
    expect(resB.body.expiredCount).toBe(1);
    expect(resB.body.nearExpiryCount).toBe(0);
    expect(resB.body.batches.map((b) => b.batchNumber)).toEqual(['B-EXP']);
  });
});
