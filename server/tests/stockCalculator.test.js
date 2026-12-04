import { describe, expect, test } from '@jest/globals';
import {
  BATCH_STATUS,
  computeBatchMetrics,
  computeBatchStatus,
  computeDaysLeft,
  computeSellableStock,
  isLowStock,
  sortBatchesFEFO,
} from '../utils/stockCalculator.js';

describe('stockCalculator', () => {
  const today = '2026-12-03';

  describe('boundary dates with nearExpiryDays = 30', () => {
    const warnDays = 30;

    test('expired yesterday returns EXPIRED and daysLeft = -1', () => {
      const result = computeBatchMetrics(
        { quantity: 15, expiryDate: '2026-12-02' },
        warnDays,
        today
      );
      expect(result).toEqual({ daysLeft: -1, status: BATCH_STATUS.EXPIRED });
    });

    test('expiring today returns NEAR EXPIRY and daysLeft = 0 (not expired)', () => {
      const result = computeBatchMetrics(
        { quantity: 10, expiryDate: '2026-12-03' },
        warnDays,
        today
      );
      expect(result).toEqual({ daysLeft: 0, status: BATCH_STATUS.NEAR_EXPIRY });
    });

    test('expiring in 29 days returns NEAR EXPIRY', () => {
      const result = computeBatchMetrics(
        { quantity: 20, expiryDate: '2027-01-01' },
        warnDays,
        today
      );
      expect(result).toEqual({ daysLeft: 29, status: BATCH_STATUS.NEAR_EXPIRY });
    });

    test('expiring in 30 days returns NEAR EXPIRY', () => {
      const result = computeBatchMetrics(
        { quantity: 20, expiryDate: '2027-01-02' },
        warnDays,
        today
      );
      expect(result).toEqual({ daysLeft: 30, status: BATCH_STATUS.NEAR_EXPIRY });
    });

    test('expiring in 31 days returns OK for 30-day window and NEAR EXPIRY for 60-day window', () => {
      expect(
        computeBatchMetrics({ quantity: 20, expiryDate: '2027-01-03' }, 30, today)
      ).toEqual({ daysLeft: 31, status: BATCH_STATUS.OK });

      expect(
        computeBatchMetrics({ quantity: 20, expiryDate: '2027-01-03' }, 60, today)
      ).toEqual({ daysLeft: 31, status: BATCH_STATUS.NEAR_EXPIRY });
    });
  });

  describe('zero-quantity batches', () => {
    test('always return EMPTY regardless of expiry date', () => {
      expect(
        computeBatchStatus({ quantity: 0, expiryDate: '2026-12-01', nearExpiryDays: 30, today })
      ).toBe(BATCH_STATUS.EMPTY);
      expect(
        computeBatchStatus({ quantity: 0, expiryDate: '2026-12-03', nearExpiryDays: 30, today })
      ).toBe(BATCH_STATUS.EMPTY);
      expect(
        computeBatchStatus({ quantity: 0, expiryDate: '2027-06-01', nearExpiryDays: 30, today })
      ).toBe(BATCH_STATUS.EMPTY);
    });
  });

  describe('date-only comparison ignores time-of-day drift', () => {
    test('Date objects with late-night timestamps still compare by calendar date', () => {
      const lateExpiry = new Date('2026-12-03T23:59:59.999Z');
      const earlyToday = new Date('2026-12-03T00:00:00.000Z');
      expect(computeDaysLeft(lateExpiry, earlyToday)).toBe(0);
      expect(
        computeBatchStatus({
          quantity: 5,
          expiryDate: lateExpiry,
          nearExpiryDays: 30,
          today: earlyToday,
        })
      ).toBe(BATCH_STATUS.NEAR_EXPIRY);
    });
  });

  describe('sellableStock, lowStock, and FEFO sorting', () => {
    test('computeSellableStock excludes expired batches and includes expiring-today and OK batches', () => {
      const batches = [
        { quantity: 15, expiryDate: '2026-12-02' }, // expired -> excluded
        { quantity: 10, expiryDate: '2026-12-03' }, // today -> included
        { quantity: 40, expiryDate: '2027-01-15' }, // ok -> included
      ];
      expect(computeSellableStock(batches, today)).toBe(50);
    });

    test('isLowStock is true when sellableStock <= lowStockThreshold', () => {
      expect(isLowStock(50, 50)).toBe(true);
      expect(isLowStock(49, 50)).toBe(true);
      expect(isLowStock(51, 50)).toBe(false);
    });

    test('sortBatchesFEFO sorts earliest expiryDate first without mutating input', () => {
      const batches = [
        { batchNumber: 'B-LATE', expiryDate: '2027-05-01' },
        { batchNumber: 'B-EXP', expiryDate: '2026-11-15' },
        { batchNumber: 'B-SOON', expiryDate: '2027-01-10' },
      ];
      const sorted = sortBatchesFEFO(batches);
      expect(sorted.map((b) => b.batchNumber)).toEqual(['B-EXP', 'B-SOON', 'B-LATE']);
      expect(batches.map((b) => b.batchNumber)).toEqual(['B-LATE', 'B-EXP', 'B-SOON']);
    });
  });
});
