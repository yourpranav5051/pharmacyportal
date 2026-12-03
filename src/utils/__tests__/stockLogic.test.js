import { describe, expect, it } from 'vitest';
import {
  BATCH_STATUS,
  addDaysToDateString,
  calculateDashboardMetrics,
  enrichMedicineWithBatches,
  getBatchStatus,
  validateBatchInput,
  validateMedicineInput,
  validateStockChange,
} from '../stockLogic';

describe('MedStock Section 10 Testing & Quality Rules', () => {
  const today = '2026-10-27';

  it('1. Expired batch detection: yesterday is EXPIRED, today is NOT expired', () => {
    const yesterday = addDaysToDateString(today, -1);
    const yesterdayRes = getBatchStatus({ quantity: 20, expiryDate: yesterday }, 60, today);
    expect(yesterdayRes.status).toBe(BATCH_STATUS.EXPIRED);
    expect(yesterdayRes.daysLeft).toBe(-1);

    const todayRes = getBatchStatus({ quantity: 20, expiryDate: today }, 60, today);
    expect(todayRes.status).toBe(BATCH_STATUS.NEAR_EXPIRY);
    expect(todayRes.daysLeft).toBe(0);
  });

  it('2. Near-expiry calculation boundary: 29, 30, 31 days with warning 30 vs 60', () => {
    const d29 = addDaysToDateString(today, 29);
    const d30 = addDaysToDateString(today, 30);
    const d31 = addDaysToDateString(today, 31);

    expect(getBatchStatus({ quantity: 10, expiryDate: d29 }, 30, today).status).toBe(
      BATCH_STATUS.NEAR_EXPIRY
    );
    expect(getBatchStatus({ quantity: 10, expiryDate: d30 }, 30, today).status).toBe(
      BATCH_STATUS.NEAR_EXPIRY
    );
    expect(getBatchStatus({ quantity: 10, expiryDate: d31 }, 30, today).status).toBe(
      BATCH_STATUS.OK
    );

    // Changing warning period from 30 to 60 makes 31 days NEAR EXPIRY
    expect(getBatchStatus({ quantity: 10, expiryDate: d31 }, 60, today).status).toBe(
      BATCH_STATUS.NEAR_EXPIRY
    );
  });

  it('3. Empty batch (quantity 0) does not create expired or near-expiry alerts', () => {
    const yesterday = addDaysToDateString(today, -5);
    const res = getBatchStatus({ quantity: 0, expiryDate: yesterday }, 60, today);
    expect(res.status).toBe(BATCH_STATUS.EMPTY);
  });

  it('4. Low-stock calculation: 51 OK, 50 and 49 LOW; expired stock excluded from sellableStock', () => {
    const med = {
      _id: 'm1',
      pharmacyId: 'p1',
      name: 'Paracetamol',
      strength: '500 mg',
      form: 'Tablet',
      unit: 'strip',
      lowStockThreshold: 50,
    };

    const expiredBatch = {
      _id: 'b_exp',
      pharmacyId: 'p1',
      medicineId: 'm1',
      batchNumber: 'OLD-1',
      quantity: 100,
      expiryDate: '2026-10-20',
    };

    const ok51 = enrichMedicineWithBatches(
      med,
      [expiredBatch, { _id: 'b1', pharmacyId: 'p1', medicineId: 'm1', batchNumber: 'A', quantity: 51, expiryDate: '2027-03-31' }],
      60,
      today
    );
    expect(ok51.sellableStock).toBe(51);
    expect(ok51.expiredStock).toBe(100);
    expect(ok51.isLowStock).toBe(false);

    const low50 = enrichMedicineWithBatches(
      med,
      [expiredBatch, { _id: 'b1', pharmacyId: 'p1', medicineId: 'm1', batchNumber: 'A', quantity: 50, expiryDate: '2027-03-31' }],
      60,
      today
    );
    expect(low50.sellableStock).toBe(50);
    expect(low50.isLowStock).toBe(true);

    const low49 = enrichMedicineWithBatches(
      med,
      [expiredBatch, { _id: 'b1', pharmacyId: 'p1', medicineId: 'm1', batchNumber: 'A', quantity: 49, expiryDate: '2027-03-31' }],
      60,
      today
    );
    expect(low49.sellableStock).toBe(49);
    expect(low49.isLowStock).toBe(true);
  });

  it('5. Prevention of negative stock & decimal/invalid deltas', () => {
    const overReduce = validateStockChange(10, 'reduce', '11', 'strips');
    expect(overReduce.valid).toBe(false);
    expect(overReduce.nextQuantity).toBe(10);

    const decimalReduce = validateStockChange(10, 'reduce', '2.5', 'strips');
    expect(decimalReduce.valid).toBe(false);

    const validReduce = validateStockChange(10, 'reduce', '10', 'strips');
    expect(validReduce.valid).toBe(true);
    expect(validReduce.nextQuantity).toBe(0);
  });

  it('6. Multiple batches, FEFO ordering & accurate dashboard totals (PDF worked example)', () => {
    const meds = [
      {
        _id: 'm1',
        pharmacyId: 'p1',
        name: 'Paracetamol',
        strength: '500 mg',
        form: 'Tablet',
        unit: 'strip',
        lowStockThreshold: 70,
      },
    ];
    const batches = [
      {
        _id: 'b2',
        pharmacyId: 'p1',
        medicineId: 'm1',
        batchNumber: 'Batch B',
        quantity: 60,
        expiryDate: '2027-03-31',
      },
      {
        _id: 'b1',
        pharmacyId: 'p1',
        medicineId: 'm1',
        batchNumber: 'Batch A',
        quantity: 40,
        expiryDate: '2026-11-30',
      },
    ];

    const octMetrics = calculateDashboardMetrics(meds, batches, 60, '2026-10-27');
    expect(octMetrics.counts.nearExpiryBatches).toBe(1);
    expect(octMetrics.counts.expiredBatches).toBe(0);
    expect(octMetrics.counts.totalSellableUnits).toBe(100);
    expect(octMetrics.counts.lowStockMedicines).toBe(0);
    // FEFO puts Batch A (2026-11-30) before Batch B (2027-03-31)
    expect(octMetrics.enrichedMedicines[0].batches[0].batchNumber).toBe('Batch A');

    // On 1 December 2026, Batch A is expired, sellable drops to 60 <= 70 (low stock!)
    const decMetrics = calculateDashboardMetrics(meds, batches, 60, '2026-12-01');
    expect(decMetrics.counts.expiredBatches).toBe(1);
    expect(decMetrics.counts.totalSellableUnits).toBe(60);
    expect(decMetrics.counts.lowStockMedicines).toBe(1);
  });

  it('7. Input validation rejects empty names, impossible dates, and duplicate batch numbers', () => {
    const badMed = validateMedicineInput({
      name: '   ',
      strength: '500 mg',
      form: 'Tablet',
      unit: 'strip',
      lowStockThreshold: '-1',
    });
    expect(badMed.valid).toBe(false);
    expect(badMed.errors.name).toBeTruthy();
    expect(badMed.errors.lowStockThreshold).toBeTruthy();

    const existing = [
      {
        _id: 'b1',
        pharmacyId: 'p1',
        medicineId: 'm1',
        batchNumber: 'A-1042',
        quantity: 40,
        expiryDate: '2026-11-30',
      },
    ];
    const badBatch = validateBatchInput(
      {
        pharmacyId: 'p1',
        medicineId: 'm1',
        batchNumber: 'a-1042',
        quantity: '10.5',
        expiryDate: '2026-02-30',
      },
      existing
    );
    expect(badBatch.valid).toBe(false);
    expect(badBatch.errors.batchNumber).toBeTruthy();
    expect(badBatch.errors.quantity).toBeTruthy();
    expect(badBatch.errors.expiryDate).toBeTruthy();
  });
});
