import bcrypt from 'bcrypt';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import mongoose from 'mongoose';
import { connectDatabase } from './src/config/db.js';
import { env } from './src/config/env.js';
import { Batch } from './models/Batch.js';
import { Medicine } from './models/Medicine.js';
import { Pharmacy } from './models/Pharmacy.js';
import { User } from './models/User.js';
import { getTodayDateString } from './utils/stockCalculator.js';

dayjs.extend(utc);

function dateOffset(todayStr, days) {
  return dayjs.utc(todayStr, 'YYYY-MM-DD', true).add(days, 'day').toDate();
}

async function seed() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required to run seed.js (see .env.example)');
  }

  await connectDatabase(env.mongodbUri);
  await Promise.all([Pharmacy.init(), User.init(), Medicine.init(), Batch.init()]);

  await Promise.all([
    Batch.deleteMany({}),
    Medicine.deleteMany({}),
    User.deleteMany({}),
    Pharmacy.deleteMany({}),
  ]);

  const todayStr = getTodayDateString(env.appTimezone);
  const demoPasswordHash = await bcrypt.hash('demo1234', 10);

  const [pharmacyA, pharmacyB] = await Pharmacy.create([
    { name: 'Demo Pharmacy A', nearExpiryDays: 60 },
    { name: 'Demo Pharmacy B', nearExpiryDays: 45 },
  ]);

  await User.create([
    {
      pharmacyId: pharmacyA._id,
      name: 'Alice Pharmacist',
      email: 'pharmacist.a@medstock.local',
      passwordHash: demoPasswordHash,
      role: 'pharmacist',
    },
    {
      pharmacyId: pharmacyB._id,
      name: 'Bob Pharmacist',
      email: 'pharmacist.b@medstock.local',
      passwordHash: demoPasswordHash,
      role: 'pharmacist',
    },
  ]);

  const [paraA, amoxA, ibuA, paraB, cetB] = await Medicine.create([
    {
      pharmacyId: pharmacyA._id,
      name: 'Paracetamol',
      strength: '500mg',
      form: 'Tablet',
      unit: 'tablets',
      lowStockThreshold: 70,
    },
    {
      pharmacyId: pharmacyA._id,
      name: 'Amoxicillin',
      strength: '250mg',
      form: 'Capsule',
      unit: 'capsules',
      lowStockThreshold: 30,
    },
    {
      pharmacyId: pharmacyA._id,
      name: 'Ibuprofen',
      strength: '400mg',
      form: 'Tablet',
      unit: 'tablets',
      lowStockThreshold: 20,
    },
    {
      pharmacyId: pharmacyB._id,
      name: 'Paracetamol',
      strength: '500mg',
      form: 'Tablet',
      unit: 'tablets',
      lowStockThreshold: 50,
    },
    {
      pharmacyId: pharmacyB._id,
      name: 'Cetirizine',
      strength: '10mg',
      form: 'Tablet',
      unit: 'tablets',
      lowStockThreshold: 25,
    },
  ]);

  await Batch.create([
    // Pharmacy A: Paracetamol 500mg (expired, near-expiry, and OK batches)
    {
      pharmacyId: pharmacyA._id,
      medicineId: paraA._id,
      batchNumber: 'PARA-A-EXP',
      quantity: 15,
      expiryDate: dateOffset(todayStr, -1),
    },
    {
      pharmacyId: pharmacyA._id,
      medicineId: paraA._id,
      batchNumber: 'PARA-A-NEAR',
      quantity: 40,
      expiryDate: dateOffset(todayStr, 25),
    },
    {
      pharmacyId: pharmacyA._id,
      medicineId: paraA._id,
      batchNumber: 'PARA-A-OK',
      quantity: 60,
      expiryDate: dateOffset(todayStr, 150),
    },
    // Pharmacy A: Amoxicillin 250mg (near expiry + low stock)
    {
      pharmacyId: pharmacyA._id,
      medicineId: amoxA._id,
      batchNumber: 'AMOX-A-01',
      quantity: 10,
      expiryDate: dateOffset(todayStr, 10),
    },
    // Pharmacy A: Ibuprofen 400mg (zero-quantity batch -> EMPTY)
    {
      pharmacyId: pharmacyA._id,
      medicineId: ibuA._id,
      batchNumber: 'IBU-A-00',
      quantity: 0,
      expiryDate: dateOffset(todayStr, 40),
    },
    // Pharmacy B: isolated tenant records
    {
      pharmacyId: pharmacyB._id,
      medicineId: paraB._id,
      batchNumber: 'PARA-B-01',
      quantity: 100,
      expiryDate: dateOffset(todayStr, 120),
    },
    {
      pharmacyId: pharmacyB._id,
      medicineId: cetB._id,
      batchNumber: 'CET-B-EXP',
      quantity: 12,
      expiryDate: dateOffset(todayStr, -3),
    },
  ]);

  console.log('Seeded 2 pharmacies, 2 users, 5 medicines, and 7 batches.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
