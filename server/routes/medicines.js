import express from 'express';
import mongoose from 'mongoose';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { Batch } from '../models/Batch.js';
import { Medicine } from '../models/Medicine.js';
import { Pharmacy } from '../models/Pharmacy.js';
import { env } from '../src/config/env.js';
import {
  computeBatchMetrics,
  computeSellableStock,
  getTodayDateString,
  isLowStock,
  sortBatchesFEFO,
  toDateOnly,
} from '../utils/stockCalculator.js';

const router = express.Router();

router.use(authMiddleware);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateMedicinePayload(body) {
  const { name, strength, form, unit, lowStockThreshold } = body ?? {};
  const fieldErrors = {};

  if (typeof name !== 'string' || !name.trim()) {
    fieldErrors.name = 'Medicine name is required';
  } else if (name.trim().length > 150) {
    fieldErrors.name = 'Medicine name must be at most 150 characters';
  }

  if (typeof strength !== 'string' || !strength.trim()) {
    fieldErrors.strength = 'Strength is required';
  } else if (strength.trim().length > 50) {
    fieldErrors.strength = 'Strength must be at most 50 characters';
  }

  if (typeof form !== 'string' || !form.trim()) {
    fieldErrors.form = 'Form is required';
  } else if (form.trim().length > 50) {
    fieldErrors.form = 'Form must be at most 50 characters';
  }

  if (typeof unit !== 'string' || !unit.trim()) {
    fieldErrors.unit = 'Unit is required';
  } else if (unit.trim().length > 30) {
    fieldErrors.unit = 'Unit must be at most 30 characters';
  }

  if (
    typeof lowStockThreshold !== 'number' ||
    !Number.isInteger(lowStockThreshold) ||
    lowStockThreshold < 0
  ) {
    fieldErrors.lowStockThreshold = 'lowStockThreshold must be an integer >= 0';
  }

  return {
    fieldErrors,
    data: {
      name: typeof name === 'string' ? name.trim() : '',
      strength: typeof strength === 'string' ? strength.trim() : '',
      form: typeof form === 'string' ? form.trim() : '',
      unit: typeof unit === 'string' ? unit.trim() : '',
      lowStockThreshold,
    },
  };
}

export function buildMedicineSummary(medicine, batches, nearExpiryDays, todayStr) {
  const sortedBatches = sortBatchesFEFO(batches);
  const sellableStock = computeSellableStock(sortedBatches, todayStr);

  let earliestNonExpired = null;
  let earliestOverall = null;
  let expiredStock = 0;
  let expiredBatchesCount = 0;
  let nearExpiryBatchesCount = 0;

  const enrichedBatches = sortedBatches.map((batch) => {
    const dateStr = toDateOnly(batch.expiryDate);
    if (!earliestOverall) {
      earliestOverall = dateStr;
    }
    const { status, daysLeft } = computeBatchMetrics(batch, nearExpiryDays, todayStr);
    if (batch.quantity > 0 && daysLeft >= 0 && !earliestNonExpired) {
      earliestNonExpired = dateStr;
    }
    if (daysLeft < 0) {
      expiredStock += batch.quantity;
    }
    if (status === 'EXPIRED') {
      expiredBatchesCount += 1;
    } else if (status === 'NEAR EXPIRY') {
      nearExpiryBatchesCount += 1;
    }

    return {
      id: String(batch._id),
      medicineId: String(batch.medicineId),
      batchNumber: batch.batchNumber,
      quantity: batch.quantity,
      expiryDate: dateStr,
      status,
      daysLeft,
    };
  });

  return {
    id: String(medicine._id),
    name: medicine.name,
    strength: medicine.strength,
    form: medicine.form,
    unit: medicine.unit,
    lowStockThreshold: medicine.lowStockThreshold,
    sellableStock,
    expiredStock,
    expiredBatchesCount,
    nearExpiryBatchesCount,
    earliestExpiryDate: earliestNonExpired ?? earliestOverall,
    isLowStock: isLowStock(sellableStock, medicine.lowStockThreshold),
    batchCount: sortedBatches.length,
    batches: enrichedBatches,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const pharmacyId = req.user.pharmacyId;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const filter = { pharmacyId };
    if (search) {
      filter.name = { $regex: escapeRegex(search), $options: 'i' };
    }

    const medicines = await Medicine.find(filter).sort({ name: 1, _id: 1 });
    if (medicines.length === 0) {
      return res.status(200).json({ medicines: [] });
    }

    const pharmacy = await Pharmacy.findOne({ _id: pharmacyId });
    if (!pharmacy) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Pharmacy not found',
        fieldErrors: {},
      });
    }

    const medIds = medicines.map((m) => m._id);
    const allBatches = await Batch.find({
      pharmacyId,
      medicineId: { $in: medIds },
    }).sort({ expiryDate: 1, _id: 1 });

    const batchesByMed = new Map();
    for (const batch of allBatches) {
      const key = String(batch.medicineId);
      if (!batchesByMed.has(key)) {
        batchesByMed.set(key, []);
      }
      batchesByMed.get(key).push(batch);
    }

    const todayStr = getTodayDateString(env.appTimezone);
    const result = medicines.map((med) =>
      buildMedicineSummary(
        med,
        batchesByMed.get(String(med._id)) || [],
        pharmacy.nearExpiryDays,
        todayStr
      )
    );

    return res.status(200).json({ medicines: result });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { fieldErrors, data } = validateMedicinePayload(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    const medicine = await Medicine.create({
      pharmacyId: req.user.pharmacyId,
      ...data,
    });

    const todayStr = getTodayDateString(env.appTimezone);
    return res.status(201).json(buildMedicineSummary(medicine, [], 60, todayStr));
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: 409,
        error: 'Conflict',
        message: 'Medicine with this name, strength, and form already exists',
        fieldErrors: {},
      });
    }
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    const { fieldErrors, data } = validateMedicinePayload(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    const pharmacyId = req.user.pharmacyId;
    const updated = await Medicine.findOneAndUpdate(
      { _id: id, pharmacyId },
      { $set: data },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    const [pharmacy, batches] = await Promise.all([
      Pharmacy.findOne({ _id: pharmacyId }),
      Batch.find({ pharmacyId, medicineId: updated._id }).sort({ expiryDate: 1, _id: 1 }),
    ]);

    const todayStr = getTodayDateString(env.appTimezone);
    return res.status(200).json(
      buildMedicineSummary(updated, batches, pharmacy?.nearExpiryDays ?? 60, todayStr)
    );
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: 409,
        error: 'Conflict',
        message: 'Medicine with this name, strength, and form already exists',
        fieldErrors: {},
      });
    }
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const pharmacyId = req.user.pharmacyId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    const deleted = await Medicine.findOneAndDelete({ _id: id, pharmacyId });
    if (!deleted) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    await Batch.deleteMany({ pharmacyId, medicineId: deleted._id });
    return res.status(200).json({ deleted: true, id: String(deleted._id) });
  } catch (err) {
    return next(err);
  }
});

export default router;
