import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { getPharmacyInventorySnapshot } from '../services/inventorySnapshot.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', async (req, res, next) => {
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
      counts: snapshot.counts,
      expiredBatches: snapshot.expiredBatches,
      nearExpiryBatches: snapshot.nearExpiryBatches,
      lowStockMedicines: snapshot.lowStockMedicines,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
