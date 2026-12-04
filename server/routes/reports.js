import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { getPharmacyInventorySnapshot } from '../services/inventorySnapshot.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/inventory', async (req, res, next) => {
  try {
    const snapshot = await getPharmacyInventorySnapshot(req.user.pharmacyId);
    if (!snapshot) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Pharmacy not found',
        fieldErrors: {},
      });
    }

    return res.status(200).json({
      nearExpiryDays: snapshot.nearExpiryDays,
      totalMedicinesCount: snapshot.counts.totalMedicinesCount,
      medicines: snapshot.inventoryReport,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/expiry', async (req, res, next) => {
  try {
    const snapshot = await getPharmacyInventorySnapshot(req.user.pharmacyId);
    if (!snapshot) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Pharmacy not found',
        fieldErrors: {},
      });
    }

    return res.status(200).json({
      nearExpiryDays: snapshot.nearExpiryDays,
      expiredCount: snapshot.counts.expiredBatchesCount,
      nearExpiryCount: snapshot.counts.nearExpiryBatchesCount,
      batches: snapshot.expiryAlertBatches,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
