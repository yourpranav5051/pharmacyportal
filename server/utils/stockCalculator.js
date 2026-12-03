import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

export const BATCH_STATUS = Object.freeze({
  EMPTY: 'EMPTY',
  EXPIRED: 'EXPIRED',
  NEAR_EXPIRY: 'NEAR EXPIRY',
  OK: 'OK',
});

export function getTodayDateString(tz = 'Asia/Kolkata') {
  return dayjs().tz(tz).format('YYYY-MM-DD');
}

export function toDateOnly(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error('Invalid Date object');
    }
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      const dateStr = trimmed.slice(0, 10);
      const parsed = dayjs.utc(dateStr, 'YYYY-MM-DD', true);
      if (parsed.isValid()) {
        return dateStr;
      }
    }
  }
  throw new Error(`Invalid date value: ${value}`);
}

export function computeDaysLeft(expiryDate, today = getTodayDateString()) {
  const expiryStr = toDateOnly(expiryDate);
  const todayStr = toDateOnly(today);
  const expiry = dayjs.utc(expiryStr, 'YYYY-MM-DD', true);
  const base = dayjs.utc(todayStr, 'YYYY-MM-DD', true);
  return expiry.diff(base, 'day');
}

export function computeBatchStatus({
  quantity,
  expiryDate,
  nearExpiryDays = 60,
  today = getTodayDateString(),
}) {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error('Quantity must be an integer >= 0');
  }
  if (quantity === 0) {
    return BATCH_STATUS.EMPTY;
  }
  const daysLeft = computeDaysLeft(expiryDate, today);
  if (daysLeft < 0) {
    return BATCH_STATUS.EXPIRED;
  }
  if (daysLeft <= nearExpiryDays) {
    return BATCH_STATUS.NEAR_EXPIRY;
  }
  return BATCH_STATUS.OK;
}

export function computeBatchMetrics(
  batch,
  nearExpiryDays = 60,
  today = getTodayDateString()
) {
  const daysLeft = computeDaysLeft(batch.expiryDate, today);
  const status = computeBatchStatus({
    quantity: batch.quantity,
    expiryDate: batch.expiryDate,
    nearExpiryDays,
    today,
  });
  return { daysLeft, status };
}

export function computeSellableStock(batches, today = getTodayDateString()) {
  return batches.reduce((sum, batch) => {
    const daysLeft = computeDaysLeft(batch.expiryDate, today);
    if (daysLeft >= 0) {
      return sum + batch.quantity;
    }
    return sum;
  }, 0);
}

export function isLowStock(sellableStock, lowStockThreshold) {
  return sellableStock <= lowStockThreshold;
}

export function sortBatchesFEFO(batches) {
  return [...batches].sort((a, b) =>
    toDateOnly(a.expiryDate).localeCompare(toDateOnly(b.expiryDate))
  );
}
