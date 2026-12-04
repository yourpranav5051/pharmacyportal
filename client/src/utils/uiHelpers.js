export const BATCH_STATUS = {
  EXPIRED: 'EXPIRED',
  NEAR_EXPIRY: 'NEAR EXPIRY',
  OK: 'OK',
  EMPTY: 'EMPTY',
};

export function getTodayDateString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

export function formatDisplayDate(dateStr) {
  const ms = parseDateOnlyMs(dateStr);
  if (ms === null) return dateStr || '—';
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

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

export function validateMedicineInput(input) {
  const errors = {};
  const name = (input.name || '').trim();
  const strength = (input.strength || '').trim();
  const form = (input.form || '').trim();
  const unit = (input.unit || '').trim();
  const thresholdRaw = String(input.lowStockThreshold ?? '').trim();

  if (!name) {
    errors.name = 'Medicine name is required.';
  } else if (name.length > 150) {
    errors.name = 'Medicine name must be 150 characters or fewer.';
  }

  if (!strength) {
    errors.strength = 'Strength / pack size is required.';
  } else if (strength.length > 50) {
    errors.strength = 'Strength must be 50 characters or fewer.';
  }

  if (!form) {
    errors.form = 'Form is required.';
  }

  if (!unit) {
    errors.unit = 'Counting unit is required.';
  }

  let lowStockThreshold = 0;
  if (thresholdRaw === '' || !/^\d+$/.test(thresholdRaw)) {
    errors.lowStockThreshold = 'Threshold must be a whole number (0 or more).';
  } else {
    lowStockThreshold = Number(thresholdRaw);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: { name, strength, form, unit, lowStockThreshold },
  };
}

export function validateBatchInput(input) {
  const errors = {};
  const batchNumber = (input.batchNumber || '').trim();
  const qtyRaw = String(input.quantity ?? '').trim();
  const expiryDate = (input.expiryDate || '').trim();

  if (!batchNumber) {
    errors.batchNumber = 'Batch number is required.';
  } else if (batchNumber.length > 60) {
    errors.batchNumber = 'Batch number must be 60 characters or fewer.';
  }

  let quantity = 0;
  if (qtyRaw === '' || !/^\d+$/.test(qtyRaw)) {
    errors.quantity = 'Quantity must be a whole number (0 or more).';
  } else {
    quantity = Number(qtyRaw);
  }

  if (!expiryDate) {
    errors.expiryDate = 'Expiry date is required.';
  } else if (parseDateOnlyMs(expiryDate) === null) {
    errors.expiryDate = 'Enter a valid calendar date (YYYY-MM-DD).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: { batchNumber, quantity, expiryDate },
  };
}

export function validateStockChange(currentQty, action, amountInput, unit = 'units') {
  const raw = String(amountInput ?? '').trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return {
      valid: false,
      error: 'Enter a valid whole number greater than 0.',
      nextQuantity: currentQty,
    };
  }

  const amount = Number(raw);
  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      valid: false,
      error: 'Quantity change must be at least 1.',
      nextQuantity: currentQty,
    };
  }

  if (action === 'reduce') {
    if (amount > currentQty) {
      return {
        valid: false,
        error: `Cannot reduce by ${amount} ${unit}: only ${currentQty} ${unit} in this batch.`,
        nextQuantity: currentQty,
      };
    }
    return {
      valid: true,
      error: null,
      nextQuantity: currentQty - amount,
    };
  }

  return {
    valid: true,
    error: null,
    nextQuantity: currentQty + amount,
  };
}
