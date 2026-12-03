/**
 * Pure business logic for MedStock expiry status, sellable stock,
 * low-stock detection, FEFO ordering, and input validation.
 *
 * Follows MedStock Specification Sections 05 & 10:
 * - Compare dates only (YYYY-MM-DD) to avoid timezone / time-of-day bugs.
 * - Never persist computed status; always derive dynamically from today's date.
 * - Exclude expired batches from sellable stock.
 * - Treat quantity === 0 as EMPTY (ignored in expiry alerts).
 */

export const BATCH_STATUS = {
  EXPIRED: 'EXPIRED',
  NEAR_EXPIRY: 'NEAR EXPIRY',
  OK: 'OK',
  EMPTY: 'EMPTY',
};

/**
 * Returns today's local calendar date as 'YYYY-MM-DD'.
 * @param {Date} [now]
 * @returns {string}
 */
export function getTodayDateString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates and parses a 'YYYY-MM-DD' string into UTC midnight epoch ms.
 * Returns null if the date string is malformed or represents an impossible date (e.g. 2026-02-30).
 * @param {string} dateStr
 * @returns {number | null}
 */
export function parseDateOnlyMs(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/**
 * Adds a number of days to a 'YYYY-MM-DD' string and returns 'YYYY-MM-DD'.
 * Useful for seed data and relative date displays.
 * @param {string} dateStr
 * @param {number} offsetDays
 * @returns {string}
 */
export function addDaysToDateString(dateStr, offsetDays) {
  const ms = parseDateOnlyMs(dateStr);
  if (ms === null) return getTodayDateString();
  const d = new Date(ms + offsetDays * 86400000);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes integer days left from todayDateStr to expiryDateStr.
 * Negative => already expired. 0 => expires today.
 * @param {string} expiryDateStr
 * @param {string} [todayDateStr]
 * @returns {number}
 */
export function calculateDaysLeft(expiryDateStr, todayDateStr = getTodayDateString()) {
  const expMs = parseDateOnlyMs(expiryDateStr);
  const todayMs = parseDateOnlyMs(todayDateStr);
  if (expMs === null || todayMs === null) {
    throw new Error('Invalid date format; expected YYYY-MM-DD');
  }
  return Math.round((expMs - todayMs) / 86400000);
}

/**
 * Computes the dynamic status of a batch.
 * @param {{ quantity: number, expiryDate: string }} batch
 * @param {number} warnDays
 * @param {string} [todayDateStr]
 * @returns {{ status: string, daysLeft: number }}
 */
export function getBatchStatus(batch, warnDays = 60, todayDateStr = getTodayDateString()) {
  const daysLeft = calculateDaysLeft(batch.expiryDate, todayDateStr);
  const qty = Number(batch.quantity);

  if (qty === 0) {
    return { status: BATCH_STATUS.EMPTY, daysLeft };
  }
  if (daysLeft < 0) {
    return { status: BATCH_STATUS.EXPIRED, daysLeft };
  }
  if (daysLeft <= Number(warnDays)) {
    return { status: BATCH_STATUS.NEAR_EXPIRY, daysLeft };
  }
  return { status: BATCH_STATUS.OK, daysLeft };
}

/**
 * Sorts batches using FEFO (First Expired, First Out).
 * Active (non-empty) batches are ordered earliest-expiry-first,
 * followed by empty batches ordered by expiry date.
 * @param {Array} batches
 * @returns {Array}
 */
export function sortBatchesFEFO(batches) {
  return [...batches].sort((a, b) => {
    const aEmpty = Number(a.quantity) === 0 ? 1 : 0;
    const bEmpty = Number(b.quantity) === 0 ? 1 : 0;
    if (aEmpty !== bEmpty) return aEmpty - bEmpty;
    return a.expiryDate.localeCompare(b.expiryDate);
  });
}

/**
 * Enriches a medicine with its computed batches, sellable stock, expired stock,
 * earliest non-empty/non-expired expiry date, and low-stock flag.
 * @param {Object} medicine
 * @param {Array} allBatches
 * @param {number} warnDays
 * @param {string} [todayDateStr]
 */
export function enrichMedicineWithBatches(
  medicine,
  allBatches,
  warnDays = 60,
  todayDateStr = getTodayDateString()
) {
  const rawBatches = allBatches.filter(
    (b) => b.medicineId === medicine._id && b.pharmacyId === medicine.pharmacyId
  );

  const enrichedBatches = sortBatchesFEFO(rawBatches).map((batch) => {
    const { status, daysLeft } = getBatchStatus(batch, warnDays, todayDateStr);
    return {
      ...batch,
      status,
      daysLeft,
    };
  });

  let sellableStock = 0;
  let expiredStock = 0;
  let expiredBatchesCount = 0;
  let nearExpiryBatchesCount = 0;
  let okBatchesCount = 0;
  let emptyBatchesCount = 0;

  for (const batch of enrichedBatches) {
    if (batch.status === BATCH_STATUS.EXPIRED) {
      expiredStock += batch.quantity;
      expiredBatchesCount += 1;
    } else if (batch.status === BATCH_STATUS.NEAR_EXPIRY) {
      sellableStock += batch.quantity;
      nearExpiryBatchesCount += 1;
    } else if (batch.status === BATCH_STATUS.OK) {
      sellableStock += batch.quantity;
      okBatchesCount += 1;
    } else {
      emptyBatchesCount += 1;
    }
  }

  const totalOnHand = sellableStock + expiredStock;
  const isLowStock = sellableStock <= Number(medicine.lowStockThreshold);

  const activeSellableBatches = enrichedBatches.filter(
    (b) => b.quantity > 0 && b.status !== BATCH_STATUS.EXPIRED
  );
  const earliestSellableBatch = activeSellableBatches[0] || null;

  // Overall medicine attention status
  let healthStatus = 'OK';
  if (expiredBatchesCount > 0) {
    healthStatus = 'HAS_EXPIRED';
  } else if (nearExpiryBatchesCount > 0) {
    healthStatus = 'NEAR_EXPIRY';
  } else if (isLowStock) {
    healthStatus = 'LOW_STOCK';
  }

  return {
    ...medicine,
    batches: enrichedBatches,
    sellableStock,
    expiredStock,
    totalOnHand,
    isLowStock,
    expiredBatchesCount,
    nearExpiryBatchesCount,
    okBatchesCount,
    emptyBatchesCount,
    earliestSellableBatch,
    healthStatus,
  };
}

/**
 * Calculates full dashboard metrics and alert lists for a single pharmacy.
 */
export function calculateDashboardMetrics(
  medicines,
  batches,
  warnDays = 60,
  todayDateStr = getTodayDateString()
) {
  const enrichedMedicines = medicines.map((m) =>
    enrichMedicineWithBatches(m, batches, warnDays, todayDateStr)
  );

  const expiredBatches = [];
  const nearExpiryBatches = [];
  const okBatches = [];

  for (const med of enrichedMedicines) {
    for (const batch of med.batches) {
      const item = {
        ...batch,
        medicineName: med.name,
        medicineStrength: med.strength,
        medicineForm: med.form,
        medicineUnit: med.unit,
      };
      if (batch.status === BATCH_STATUS.EXPIRED) {
        expiredBatches.push(item);
      } else if (batch.status === BATCH_STATUS.NEAR_EXPIRY) {
        nearExpiryBatches.push(item);
      } else if (batch.status === BATCH_STATUS.OK) {
        okBatches.push(item);
      }
    }
  }

  // Most overdue / soonest-to-expire first
  expiredBatches.sort((a, b) => a.daysLeft - b.daysLeft);
  nearExpiryBatches.sort((a, b) => a.daysLeft - b.daysLeft);

  const lowStockMedicines = enrichedMedicines
    .filter((m) => m.isLowStock)
    .sort((a, b) => a.sellableStock - a.lowStockThreshold - (b.sellableStock - b.lowStockThreshold));

  const totalSellableUnits = enrichedMedicines.reduce((sum, m) => sum + m.sellableStock, 0);
  const totalExpiredUnits = enrichedMedicines.reduce((sum, m) => sum + m.expiredStock, 0);

  return {
    enrichedMedicines,
    expiredBatches,
    nearExpiryBatches,
    okBatches,
    lowStockMedicines,
    counts: {
      totalMedicines: enrichedMedicines.length,
      totalActiveBatches: expiredBatches.length + nearExpiryBatches.length + okBatches.length,
      expiredBatches: expiredBatches.length,
      nearExpiryBatches: nearExpiryBatches.length,
      lowStockMedicines: lowStockMedicines.length,
      totalSellableUnits,
      totalExpiredUnits,
    },
  };
}

/**
 * Validates a medicine payload. Returns { valid, errors, cleaned }.
 */
export function validateMedicineInput(input) {
  const errors = {};
  const name = (input.name || '').trim();
  const strength = (input.strength || '').trim();
  const form = (input.form || '').trim();
  const unit = (input.unit || '').trim();
  const thresholdRaw = String(input.lowStockThreshold ?? '').trim();

  if (!name) {
    errors.name = 'Medicine name is required.';
  } else if (name.length > 100) {
    errors.name = 'Medicine name must be 100 characters or fewer.';
  }

  if (!strength) {
    errors.strength = 'Strength is required (e.g. 500 mg).';
  } else if (strength.length > 40) {
    errors.strength = 'Strength must be 40 characters or fewer.';
  }

  if (!form) {
    errors.form = 'Dosage form is required (e.g. Tablet).';
  }

  if (!unit) {
    errors.unit = 'Counting unit is required (e.g. strip).';
  }

  if (thresholdRaw === '' || !/^\d+$/.test(thresholdRaw)) {
    errors.lowStockThreshold = 'Low-stock threshold must be a whole number (0 or more).';
  }

  const lowStockThreshold = Number(thresholdRaw);
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    errors.lowStockThreshold = 'Low-stock threshold must be a whole number (0 or more).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      name,
      strength,
      form,
      unit,
      lowStockThreshold,
    },
  };
}

/**
 * Validates a batch payload, including unique batchNumber per medicine & pharmacy.
 */
export function validateBatchInput(input, existingBatches = [], editingBatchId = null) {
  const errors = {};
  const batchNumber = (input.batchNumber || '').trim();
  const qtyRaw = String(input.quantity ?? '').trim();
  const expiryDate = (input.expiryDate || '').trim();
  const supplier = (input.supplier || '').trim();
  const receivedDate = (input.receivedDate || '').trim();

  if (!batchNumber) {
    errors.batchNumber = 'Batch number is required.';
  } else if (batchNumber.length > 50) {
    errors.batchNumber = 'Batch number must be 50 characters or fewer.';
  } else {
    const duplicate = existingBatches.find(
      (b) =>
        b._id !== editingBatchId &&
        b.medicineId === input.medicineId &&
        b.pharmacyId === input.pharmacyId &&
        b.batchNumber.toLowerCase() === batchNumber.toLowerCase()
    );
    if (duplicate) {
      errors.batchNumber = `Batch "${batchNumber}" already exists for this medicine.`;
    }
  }

  if (qtyRaw === '' || !/^\d+$/.test(qtyRaw)) {
    errors.quantity = 'Quantity must be a whole number (0 or more).';
  }
  const quantity = Number(qtyRaw);
  if (!Number.isInteger(quantity) || quantity < 0) {
    errors.quantity = 'Quantity must be a whole number (0 or more).';
  }

  if (!expiryDate) {
    errors.expiryDate = 'Expiry date is required.';
  } else if (parseDateOnlyMs(expiryDate) === null) {
    errors.expiryDate = 'Enter a valid calendar date (YYYY-MM-DD).';
  }

  if (receivedDate && parseDateOnlyMs(receivedDate) === null) {
    errors.receivedDate = 'Enter a valid received date (YYYY-MM-DD).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      batchNumber,
      quantity,
      expiryDate,
      supplier,
      receivedDate,
    },
  };
}

/**
 * Validates a stock addition or reduction so stock never goes below zero.
 * @param {number} currentQty
 * @param {'add' | 'reduce'} action
 * @param {string | number} amountInput
 * @param {string} [unit]
 */
export function validateStockChange(currentQty, action, amountInput, unit = 'units') {
  const raw = String(amountInput ?? '').trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return {
      valid: false,
      error: 'Enter a valid whole number greater than 0.',
      nextQuantity: currentQty,
      delta: 0,
    };
  }

  const amount = Number(raw);
  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      valid: false,
      error: 'Quantity change must be at least 1.',
      nextQuantity: currentQty,
      delta: 0,
    };
  }

  if (action === 'reduce') {
    if (amount > currentQty) {
      return {
        valid: false,
        error: `Cannot reduce by ${amount} ${unit}: only ${currentQty} ${unit} in this batch.`,
        nextQuantity: currentQty,
        delta: 0,
      };
    }
    return {
      valid: true,
      error: null,
      nextQuantity: currentQty - amount,
      delta: -amount,
    };
  }

  return {
    valid: true,
    error: null,
    nextQuantity: currentQty + amount,
    delta: amount,
  };
}

/**
 * Formats a 'YYYY-MM-DD' date cleanly for display (e.g., "30 Nov 2026").
 * @param {string} dateStr
 * @returns {string}
 */
export function formatDisplayDate(dateStr) {
  const ms = parseDateOnlyMs(dateStr);
  if (ms === null) return dateStr || '—';
  const d = new Date(ms);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Formats daysLeft into a clear, pharmacist-friendly label.
 * @param {number} daysLeft
 * @param {string} status
 * @returns {string}
 */
export function formatDaysLeftLabel(daysLeft, status) {
  if (status === BATCH_STATUS.EMPTY) return 'Empty (0 left)';
  if (daysLeft < 0) {
    const overdue = Math.abs(daysLeft);
    return overdue === 1 ? 'Expired 1 day ago' : `Expired ${overdue} days ago`;
  }
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft === 1) return '1 day left';
  return `${daysLeft} days left`;
}

/**
 * Safely generates and triggers download of a CSV file.
 */
export function downloadCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
