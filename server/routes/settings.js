import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { Pharmacy } from '../models/Pharmacy.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findOne({ _id: req.user.pharmacyId });
    if (!pharmacy) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Pharmacy not found',
        fieldErrors: {},
      });
    }

    return res.status(200).json({
      pharmacyId: String(pharmacy._id),
      pharmacyName: pharmacy.name,
      nearExpiryDays: pharmacy.nearExpiryDays,
    });
  } catch (err) {
    return next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const { nearExpiryDays } = req.body ?? {};
    if (
      typeof nearExpiryDays !== 'number' ||
      !Number.isInteger(nearExpiryDays) ||
      nearExpiryDays < 1 ||
      nearExpiryDays > 365
    ) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors: {
          nearExpiryDays: 'nearExpiryDays must be an integer between 1 and 365',
        },
      });
    }

    const updated = await Pharmacy.findOneAndUpdate(
      { _id: req.user.pharmacyId },
      { $set: { nearExpiryDays } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        status: 404,
        error: 'Not Found',
        message: 'Pharmacy not found',
        fieldErrors: {},
      });
    }

    return res.status(200).json({
      pharmacyId: String(updated._id),
      pharmacyName: updated.name,
      nearExpiryDays: updated.nearExpiryDays,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
