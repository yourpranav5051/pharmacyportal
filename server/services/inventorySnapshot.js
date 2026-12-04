import { Batch } from '../models/Batch.js';
import { Medicine } from '../models/Medicine.js';
import { Pharmacy } from '../models/Pharmacy.js';
import { buildMedicineSummary } from '../routes/medicines.js';
import { env } from '../src/config/env.js';
import {
  BATCH_STATUS,
  computeBatchMetrics,
  getTodayDateString,
  toDateOnly,
} from '../utils/stockCalculator.js';

export async function getPharmacyInventorySnapshot(pharmacyId) {
  const pharmacy = await Pharmacy.findOne({ _id: pharmacyId });
  if (!pharmacy) {
    return null;
  }

  const [medicines, batches] = await Promise.all([
    Medicine.find({ pharmacyId }).sort({ name: 1, _id: 1 }),
    Batch.find({ pharmacyId }).sort({ expiryDate: 1, _id: 1 }),
  ]);

  const nearExpiryDays = pharmacy.nearExpiryDays;
  const todayStr = getTodayDateString(env.appTimezone);

  const medicineById = new Map();
  const batchesByMedId = new Map();
  for (const med of medicines) {
    const key = String(med._id);
    medicineById.set(key, med);
    batchesByMedId.set(key, []);
  }

  const expiredBatches = [];
  const nearExpiryBatches = [];
  const enrichedActiveBatchesByMed = new Map();

  for (const batch of batches) {
    const medKey = String(batch.medicineId);
    if (batchesByMedId.has(medKey)) {
      batchesByMedId.get(medKey).push(batch);
    }

    if (batch.quantity === 0) {
      continue;
    }

    const med = medicineById.get(medKey);
    if (!med) {
      continue;
    }

    const { status, daysLeft } = computeBatchMetrics(batch, nearExpiryDays, todayStr);
    const enrichedBatch = {
      id: String(batch._id),
      medicineId: medKey,
      medicineName: med.name,
      strength: med.strength,
      form: med.form,
      unit: med.unit,
      batchNumber: batch.batchNumber,
      quantity: batch.quantity,
      expiryDate: toDateOnly(batch.expiryDate),
      status,
      daysLeft,
    };

    if (!enrichedActiveBatchesByMed.has(medKey)) {
      enrichedActiveBatchesByMed.set(medKey, []);
    }
    enrichedActiveBatchesByMed.get(medKey).push(enrichedBatch);

    if (status === BATCH_STATUS.EXPIRED) {
      expiredBatches.push(enrichedBatch);
    } else if (status === BATCH_STATUS.NEAR_EXPIRY) {
      nearExpiryBatches.push(enrichedBatch);
    }
  }

  const medicineSummaries = medicines.map((med) =>
    buildMedicineSummary(
      med,
      batchesByMedId.get(String(med._id)) || [],
      nearExpiryDays,
      todayStr
    )
  );

  const lowStockMedicines = medicineSummaries.filter((m) => m.isLowStock);

  const inventoryReport = medicineSummaries.map((summary) => ({
    ...summary,
    batches: enrichedActiveBatchesByMed.get(summary.id) || [],
  }));

  const expiryAlertBatches = [...expiredBatches, ...nearExpiryBatches].sort((a, b) =>
    a.expiryDate.localeCompare(b.expiryDate)
  );

  return {
    pharmacy,
    nearExpiryDays,
    today: todayStr,
    counts: {
      expiredBatchesCount: expiredBatches.length,
      nearExpiryBatchesCount: nearExpiryBatches.length,
      lowStockMedicinesCount: lowStockMedicines.length,
      totalMedicinesCount: medicineSummaries.length,
    },
    expiredBatches,
    nearExpiryBatches,
    lowStockMedicines,
    inventoryReport,
    expiryAlertBatches,
  };
}
