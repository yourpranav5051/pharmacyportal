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

describe('Medicine & Batch Protected API', () => {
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
      email: 'alice@med.test',
      password: 'password123',
      nearExpiryDays: 60,
    });
    const regB = await request(app).post('/api/auth/register').send({
      pharmacyName: 'Pharmacy B',
      name: 'Bob',
      email: 'bob@med.test',
      password: 'password123',
      nearExpiryDays: 60,
    });

    tokenA = regA.body.token;
    tokenB = regB.body.token;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  test('requires JWT authentication on medicine and batch routes', async () => {
    expect((await request(app).get('/api/medicines')).status).toBe(401);
    expect((await request(app).post('/api/medicines').send({})).status).toBe(401);
    expect((await request(app).get('/api/medicines/507f1f77bcf86cd799439011/batches')).status).toBe(401);
    expect((await request(app).patch('/api/batches/507f1f77bcf86cd799439011/stock').send({})).status).toBe(401);
  });

  test('POST /api/medicines validates input and creates medicine for caller pharmacy', async () => {
    const badRes = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: '   ',
        strength: '',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: -1,
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.fieldErrors.name).toBeTruthy();
    expect(badRes.body.fieldErrors.strength).toBeTruthy();
    expect(badRes.body.fieldErrors.lowStockThreshold).toBeTruthy();

    const okRes = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Paracetamol',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 50,
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.name).toBe('Paracetamol');
    expect(okRes.body.sellableStock).toBe(0);
    expect(okRes.body.isLowStock).toBe(true);
    expect(okRes.body.batchCount).toBe(0);
  });

  test('GET /api/medicines?search= filters by name, excludes expired stock, and isolates tenants', async () => {
    const medA = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Paracetamol',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 70,
      });

    await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Amoxicillin',
        strength: '250mg',
        form: 'Capsule',
        unit: 'capsules',
        lowStockThreshold: 20,
      });

    // Pharmacy B creates a similarly named medicine
    await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Paracetamol',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 10,
      });

    const expDate = dateOffset(-2);
    const nearDate = dateOffset(20);
    const okDate = dateOffset(120);

    await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-EXP', quantity: 25, expiryDate: expDate });

    await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-OK', quantity: 40, expiryDate: okDate });

    await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'P-NEAR', quantity: 20, expiryDate: nearDate });

    const searchRes = await request(app)
      .get('/api/medicines?search=ceta')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.medicines).toHaveLength(1);
    expect(searchRes.body.medicines[0]).toMatchObject({
      id: medA.body.id,
      name: 'Paracetamol',
      sellableStock: 60, // 20 + 40 (expired 25 excluded)
      earliestExpiryDate: nearDate, // earliest non-expired, non-empty
      isLowStock: true, // 60 <= 70
      batchCount: 3,
    });
  });

  test('PUT /api/medicines/:id updates own medicine and returns 404 for another pharmacy', async () => {
    const medB = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Cetirizine',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 15,
      });

    const crossPut = await request(app)
      .put(`/api/medicines/${medB.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Hacked',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 1,
      });
    expect(crossPut.status).toBe(404);

    const ownPut = await request(app)
      .put(`/api/medicines/${medB.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Cetirizine Hydrochloride',
        strength: '10mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 25,
      });
    expect(ownPut.status).toBe(200);
    expect(ownPut.body.name).toBe('Cetirizine Hydrochloride');
    expect(ownPut.body.lowStockThreshold).toBe(25);
  });

  test('GET and POST /api/medicines/:id/batches sort FEFO, reject duplicate batchNumber with 400, and isolate tenants', async () => {
    const medA = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Metformin',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 30,
      });

    const later = dateOffset(150);
    const sooner = dateOffset(15);

    await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'M-LATE', quantity: 50, expiryDate: later });

    await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'M-SOON', quantity: 10, expiryDate: sooner });

    // Duplicate batchNumber for the same medicine must return clean 400
    const dupBatch = await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'M-SOON', quantity: 5, expiryDate: later });
    expect(dupBatch.status).toBe(400);
    expect(dupBatch.body.message).toMatch(/already exists/i);

    // FEFO sorting
    const listRes = await request(app)
      .get(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.batches.map((b) => b.batchNumber)).toEqual(['M-SOON', 'M-LATE']);
    expect(listRes.body.batches[0]).toMatchObject({ status: 'NEAR EXPIRY', daysLeft: 15 });
    expect(listRes.body.batches[1]).toMatchObject({ status: 'OK', daysLeft: 150 });

    // Cross-pharmacy access returns 404
    const crossGet = await request(app)
      .get(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossGet.status).toBe(404);

    const crossPost = await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ batchNumber: 'STEAL-1', quantity: 10, expiryDate: later });
    expect(crossPost.status).toBe(404);
  });

  test('PATCH /api/batches/:id/stock prevents negative stock atomically under concurrent reductions', async () => {
    const medA = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Azithromycin',
        strength: '500mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 5,
      });

    const batchRes = await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'AZ-01', quantity: 5, expiryDate: dateOffset(90) });

    const batchId = batchRes.body.id;

    // Add 5 -> quantity 10
    const addRes = await request(app)
      .patch(`/api/batches/${batchId}/stock`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'add', amount: 5 });
    expect(addRes.status).toBe(200);
    expect(addRes.body.quantity).toBe(10);

    // Reducing 11 from 10 must be rejected and leave 10
    const overReduce = await request(app)
      .patch(`/api/batches/${batchId}/stock`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'reduce', amount: 11 });
    expect(overReduce.status).toBe(409);

    // Concurrent double-click: two simultaneous reductions of 10 from 10
    const [r1, r2] = await Promise.all([
      request(app)
        .patch(`/api/batches/${batchId}/stock`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ action: 'reduce', amount: 10 }),
      request(app)
        .patch(`/api/batches/${batchId}/stock`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ action: 'reduce', amount: 10 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const stored = await Batch.findById(batchId);
    expect(stored.quantity).toBe(0);

    // Cross-pharmacy stock adjustment returns 404
    const crossPatch = await request(app)
      .patch(`/api/batches/${batchId}/stock`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ action: 'add', amount: 1 });
    expect(crossPatch.status).toBe(404);
  });

  test('PUT /api/batches/:id and DELETE /api/medicines/:id enforce tenant isolation', async () => {
    const medA = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Dolo',
        strength: '650mg',
        form: 'Tablet',
        unit: 'tablets',
        lowStockThreshold: 10,
      });

    const batchA = await request(app)
      .post(`/api/medicines/${medA.body.id}/batches`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'DL-01', quantity: 20, expiryDate: dateOffset(80) });

    // Pharmacy B cannot edit batchA or delete medA
    expect(
      (
        await request(app)
          .put(`/api/batches/${batchA.body.id}`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ batchNumber: 'DL-HACK', quantity: 1, expiryDate: dateOffset(10) })
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/medicines/${medA.body.id}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status
    ).toBe(404);

    // Pharmacy A can edit batchA
    const editRes = await request(app)
      .put(`/api/batches/${batchA.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ batchNumber: 'DL-01A', quantity: 25, expiryDate: dateOffset(90) });
    expect(editRes.status).toBe(200);
    expect(editRes.body.batchNumber).toBe('DL-01A');
    expect(editRes.body.quantity).toBe(25);

    // Pharmacy A can delete medA along with its batches
    const delRes = await request(app)
      .delete(`/api/medicines/${medA.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);
    expect(await Batch.countDocuments({ medicineId: medA.body.id })).toBe(0);
  });
});
