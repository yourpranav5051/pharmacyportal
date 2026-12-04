import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import utc from 'dayjs/plugin/utc.js';
import express from 'express';
import mongoose from 'mongoose';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { Batch } from '../models/Batch.js';
import { Medicine } from '../models/Medicine.js';
import { Pharmacy } from '../models/Pharmacy.js';
import { env } from '../src/config/env.js';
import {
  computeBatchMetrics,
  getTodayDateString,
  toDateOnly,
} from '../utils/stockCalculator.js';
import { buildMedicineSummary } from './medicines.js';

dayjs.extend(utc);
dayjs.extend(customParseFormat);

const router = express.Router();

router.use(authMiddleware);

function formatBatchResponse(batch, nearExpiryDays, todayStr) {
  const { status, daysLeft } = computeBatchMetrics(batch, nearExpiryDays, todayStr);
  return {
    id: String(batch._id),
    medicineId: String(batch.medicineId),
    batchNumber: batch.batchNumber,
    quantity: batch.quantity,
    expiryDate: toDateOnly(batch.expiryDate),
    status,
    daysLeft,
  };
}

function validateCreateBatch(body) {
  const { batchNumber, quantity, expiryDate } = body ?? {};
  const fieldErrors = {};

  if (typeof batchNumber !== 'string' || !batchNumber.trim()) {
    fieldErrors.batchNumber = 'Batch number is required';
  } else if (batchNumber.trim().length > 60) {
    fieldErrors.batchNumber = 'Batch number must be at most 60 characters';
  }

  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0) {
    fieldErrors.quantity = 'Quantity must be an integer >= 0';
  }

  let parsedDate = null;
  if (typeof expiryDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) {
    fieldErrors.expiryDate = 'Expiry date must be a valid YYYY-MM-DD date';
  } else {
    const trimmedDate = expiryDate.trim();
    const d = dayjs.utc(trimmedDate, 'YYYY-MM-DD', true);
    if (!d.isValid() || d.year() < 2000 || d.year() > 2100) {
      fieldErrors.expiryDate = 'Expiry date must be between 2000-01-01 and 2100-12-31';
    } else {
      parsedDate = new Date(`${trimmedDate}T00:00:00.000Z`);
    }
  }

  return {
    fieldErrors,
    data: {
      batchNumber: typeof batchNumber === 'string' ? batchNumber.trim() : '',
      quantity,
      expiryDate: parsedDate,
    },
  };
}

router.get('/medicines/:id/batches', async (req, res, next) => {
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

    const medicine = await Medicine.findOne({ _id: id, pharmacyId });
    if (!medicine) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    const [pharmacy, batches] = await Promise.all([
      Pharmacy.findOne({ _id: pharmacyId }),
      Batch.find({ pharmacyId, medicineId: medicine._id }).sort({ expiryDate: 1, _id: 1 }),
    ]);

    const nearExpiryDays = pharmacy?.nearExpiryDays ?? 60;
    const todayStr = getTodayDateString(env.appTimezone);

    return res.status(200).json({
      medicine: buildMedicineSummary(medicine, batches, nearExpiryDays, todayStr),
      batches: batches.map((b) => formatBatchResponse(b, nearExpiryDays, todayStr)),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/medicines/:id/batches', async (req, res, next) => {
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

    const medicine = await Medicine.findOne({ _id: id, pharmacyId });
    if (!medicine) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Medicine not found',
        fieldErrors: {},
      });
    }

    const { fieldErrors, data } = validateCreateBatch(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    const batch = await Batch.create({
      pharmacyId,
      medicineId: medicine._id,
      ...data,
    });

    const pharmacy = await Pharmacy.findOne({ _id: pharmacyId });
    const todayStr = getTodayDateString(env.appTimezone);
    return res
      .status(201)
      .json(formatBatchResponse(batch, pharmacy?.nearExpiryDays ?? 60, todayStr));
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Batch number already exists for this medicine',
        fieldErrors: {
          batchNumber: 'Batch number already exists for this medicine',
        },
      });
    }
    return next(err);
  }
});

router.put('/batches/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const pharmacyId = req.user.pharmacyId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Batch not found',
        fieldErrors: {},
      });
    }

    const { fieldErrors, data } = validateCreateBatch(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    const updated = await Batch.findOneAndUpdate(
      { _id: id, pharmacyId },
      { $set: data },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Batch not found',
        fieldErrors: {},
      });
    }

    const pharmacy = await Pharmacy.findOne({ _id: pharmacyId });
    const todayStr = getTodayDateString(env.appTimezone);
    return res
      .status(200)
      .json(formatBatchResponse(updated, pharmacy?.nearExpiryDays ?? 60, todayStr));
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Batch number already exists for this medicine',
        fieldErrors: {
          batchNumber: 'Batch number already exists for this medicine',
        },
      });
    }
    return next(err);
  }
});

router.patch('/batches/:id/stock', async (req, res, next) => {
  try {
    const { id } = req.params;
    const pharmacyId = req.user.pharmacyId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Batch not found',
        fieldErrors: {},
      });
    }

    const { action, amount } = req.body ?? {};
    const fieldErrors = {};

    if (action !== 'add' && action !== 'reduce') {
      fieldErrors.action = "action must be 'add' or 'reduce'";
    }
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
      fieldErrors.amount = 'amount must be a positive integer greater than 0';
    }
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    let updated;
    if (action === 'add') {
      updated = await Batch.findOneAndUpdate(
        { _id: id, pharmacyId },
        { $inc: { quantity: amount } },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({
          status: 404,
          error: 'Not Found',
          message: 'Batch not found',
          fieldErrors: {},
        });
      }
    } else {
      updated = await Batch.findOneAndUpdate(
        { _id: id, pharmacyId, quantity: { $gte: amount } },
        { $inc: { quantity: -amount } },
        { new: true }
      );
      if (!updated) {
        const existing = await Batch.findOne({ _id: id, pharmacyId });
        if (!existing) {
          return res.status(404).json({
            status: 404,
            error: 'Not Found',
            message: 'Batch not found',
            fieldErrors: {},
          });
        }
        return res.status(409).json({
          status: 409,
          error: 'Conflict',
          message: 'Insufficient stock: reduction would drop quantity below zero',
          fieldErrors: {},
        });
      }
    }

    const pharmacy = await Pharmacy.findOne({ _id: pharmacyId });
    const todayStr = getTodayDateString(env.appTimezone);
    return res
      .status(200)
      .json(formatBatchResponse(updated, pharmacy?.nearExpiryDays ?? 60, todayStr));
  } catch (err) {
    return next(err);
  }
});

export default router;
