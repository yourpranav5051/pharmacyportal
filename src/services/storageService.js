import { createSeedData } from '../data/seedData';
import {
  validateBatchInput,
  validateMedicineInput,
  validateStockChange,
} from '../utils/stockLogic';

const STORAGE_KEY = 'medstock_db_v1';
const SESSION_KEY = 'medstock_session_v1';

function generateId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.pharmacies) && Array.isArray(parsed.medicines)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data if storage is corrupted
  }
  const seeded = createSeedData();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetDatabase() {
  const seeded = createSeedData();
  saveDatabase(seeded);
  return seeded;
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    const db = loadDatabase();
    const user = db.users.find((u) => u._id === session.userId);
    const pharmacy = db.pharmacies.find((p) => p._id === session.pharmacyId);
    if (!user || !pharmacy) return null;
    return { user, pharmacy };
  } catch {
    return null;
  }
}

export function saveSession(session) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ userId: session.user._id, pharmacyId: session.pharmacy._id })
  );
}

/**
 * Simulates POST /api/auth/login
 */
export function loginUser(email, password) {
  const db = loadDatabase();
  const normalizedEmail = (email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user || user.password !== password) {
    throw new Error('Invalid email or password. Please check your credentials.');
  }
  const pharmacy = db.pharmacies.find((p) => p._id === user.pharmacyId);
  if (!pharmacy) {
    throw new Error('Pharmacy account not found.');
  }

  const session = { user, pharmacy };
  saveSession(session);
  return session;
}

/**
 * Registers a new isolated pharmacy account + pharmacist user.
 */
export function registerPharmacyAccount({ pharmacyName, userName, email, password, nearExpiryDays = 60 }) {
  const db = loadDatabase();
  const cleanPharmacy = (pharmacyName || '').trim();
  const cleanUser = (userName || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();

  if (!cleanPharmacy) throw new Error('Pharmacy name is required.');
  if (!cleanUser) throw new Error('Pharmacist name is required.');
  if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Enter a valid email address.');
  if (!password || password.length < 4) throw new Error('Password must be at least 4 characters.');

  const existing = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existing) throw new Error('An account with this email already exists.');

  const pharmacy = {
    _id: generateId('pharm'),
    name: cleanPharmacy,
    licenseCode: `PH-${Math.floor(1000 + Math.random() * 9000)}`,
    nearExpiryDays: Number(nearExpiryDays) || 60,
  };

  const user = {
    _id: generateId('user'),
    pharmacyId: pharmacy._id,
    name: cleanUser,
    email: cleanEmail,
    password,
    role: 'Pharmacist',
  };

  db.pharmacies.push(pharmacy);
  db.users.push(user);
  saveDatabase(db);

  const session = { user, pharmacy };
  saveSession(session);
  return session;
}

/**
 * Pharmacy-isolated data selectors and mutations
 */
export function getPharmacyData(pharmacyId) {
  const db = loadDatabase();
  return {
    pharmacy: db.pharmacies.find((p) => p._id === pharmacyId) || null,
    medicines: db.medicines.filter((m) => m.pharmacyId === pharmacyId),
    batches: db.batches.filter((b) => b.pharmacyId === pharmacyId),
    movements: db.movements
      .filter((m) => m.pharmacyId === pharmacyId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    reorderItems: db.reorderItems.filter((r) => r.pharmacyId === pharmacyId),
  };
}

export function createMedicine(pharmacyId, input) {
  const { valid, errors, cleaned } = validateMedicineInput(input);
  if (!valid) {
    const firstMsg = Object.values(errors)[0];
    const err = new Error(firstMsg);
    err.fieldErrors = errors;
    throw err;
  }

  const db = loadDatabase();
  const newMed = {
    _id: generateId('med'),
    pharmacyId,
    ...cleaned,
  };
  db.medicines.unshift(newMed);
  saveDatabase(db);
  return newMed;
}

export function updateMedicine(pharmacyId, medicineId, input) {
  const { valid, errors, cleaned } = validateMedicineInput(input);
  if (!valid) {
    const firstMsg = Object.values(errors)[0];
    const err = new Error(firstMsg);
    err.fieldErrors = errors;
    throw err;
  }

  const db = loadDatabase();
  const idx = db.medicines.findIndex(
    (m) => m._id === medicineId && m.pharmacyId === pharmacyId
  );
  if (idx === -1) throw new Error('Medicine not found in your pharmacy.');

  db.medicines[idx] = { ...db.medicines[idx], ...cleaned };
  saveDatabase(db);
  return db.medicines[idx];
}

export function deleteMedicine(pharmacyId, medicineId) {
  const db = loadDatabase();
  const exists = db.medicines.some((m) => m._id === medicineId && m.pharmacyId === pharmacyId);
  if (!exists) throw new Error('Medicine not found in your pharmacy.');

  db.medicines = db.medicines.filter(
    (m) => !(m._id === medicineId && m.pharmacyId === pharmacyId)
  );
  db.batches = db.batches.filter(
    (b) => !(b.medicineId === medicineId && b.pharmacyId === pharmacyId)
  );
  db.reorderItems = db.reorderItems.filter(
    (r) => !(r.medicineId === medicineId && r.pharmacyId === pharmacyId)
  );
  saveDatabase(db);
}

export function createBatch(pharmacyId, medicineId, input, userName = 'Pharmacist') {
  const db = loadDatabase();
  const medicine = db.medicines.find((m) => m._id === medicineId && m.pharmacyId === pharmacyId);
  if (!medicine) throw new Error('Medicine not found in your pharmacy.');

  const { valid, errors, cleaned } = validateBatchInput(
    { ...input, pharmacyId, medicineId },
    db.batches
  );
  if (!valid) {
    const firstMsg = Object.values(errors)[0];
    const err = new Error(firstMsg);
    err.fieldErrors = errors;
    throw err;
  }

  const newBatch = {
    _id: generateId('bat'),
    pharmacyId,
    medicineId,
    ...cleaned,
  };
  db.batches.push(newBatch);

  if (cleaned.quantity > 0) {
    db.movements.unshift({
      _id: generateId('mov'),
      pharmacyId,
      medicineId,
      medicineName: `${medicine.name} ${medicine.strength}`,
      batchId: newBatch._id,
      batchNumber: newBatch.batchNumber,
      action: 'add',
      delta: cleaned.quantity,
      previousQty: 0,
      newQty: cleaned.quantity,
      note: 'New batch received',
      userName,
      timestamp: new Date().toISOString(),
    });
  }

  saveDatabase(db);
  return newBatch;
}

export function updateBatchDetails(pharmacyId, batchId, input) {
  const db = loadDatabase();
  const idx = db.batches.findIndex((b) => b._id === batchId && b.pharmacyId === pharmacyId);
  if (idx === -1) throw new Error('Batch not found in your pharmacy.');

  const existing = db.batches[idx];
  const { valid, errors, cleaned } = validateBatchInput(
    { ...input, pharmacyId, medicineId: existing.medicineId },
    db.batches,
    batchId
  );
  if (!valid) {
    const firstMsg = Object.values(errors)[0];
    const err = new Error(firstMsg);
    err.fieldErrors = errors;
    throw err;
  }

  db.batches[idx] = { ...existing, ...cleaned };
  saveDatabase(db);
  return db.batches[idx];
}

export function adjustBatchStock(pharmacyId, batchId, action, amount, note = '', userName = 'Pharmacist') {
  const db = loadDatabase();
  const idx = db.batches.findIndex((b) => b._id === batchId && b.pharmacyId === pharmacyId);
  if (idx === -1) throw new Error('Batch not found in your pharmacy.');

  const batch = db.batches[idx];
  const medicine = db.medicines.find((m) => m._id === batch.medicineId && m.pharmacyId === pharmacyId);
  const unitLabel = medicine ? `${medicine.unit}s` : 'units';

  const result = validateStockChange(batch.quantity, action, amount, unitLabel);
  if (!result.valid) {
    throw new Error(result.error);
  }

  const previousQty = batch.quantity;
  db.batches[idx] = { ...batch, quantity: result.nextQuantity };

  db.movements.unshift({
    _id: generateId('mov'),
    pharmacyId,
    medicineId: batch.medicineId,
    medicineName: medicine ? `${medicine.name} ${medicine.strength}` : 'Medicine',
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    action,
    delta: result.delta,
    previousQty,
    newQty: result.nextQuantity,
    note: (note || '').trim() || (action === 'add' ? 'Stock added' : 'Stock dispensed / reduced'),
    userName,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  return db.batches[idx];
}

export function clearExpiredBatch(pharmacyId, batchId, userName = 'Pharmacist') {
  const db = loadDatabase();
  const idx = db.batches.findIndex((b) => b._id === batchId && b.pharmacyId === pharmacyId);
  if (idx === -1) throw new Error('Batch not found in your pharmacy.');

  const batch = db.batches[idx];
  if (batch.quantity === 0) return batch;

  const medicine = db.medicines.find((m) => m._id === batch.medicineId && m.pharmacyId === pharmacyId);
  const previousQty = batch.quantity;
  db.batches[idx] = { ...batch, quantity: 0 };

  db.movements.unshift({
    _id: generateId('mov'),
    pharmacyId,
    medicineId: batch.medicineId,
    medicineName: medicine ? `${medicine.name} ${medicine.strength}` : 'Medicine',
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    action: 'reduce',
    delta: -previousQty,
    previousQty,
    newQty: 0,
    note: 'Expired batch removed from shelf',
    userName,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  return db.batches[idx];
}

export function updatePharmacySettings(pharmacyId, { name, nearExpiryDays }) {
  const db = loadDatabase();
  const idx = db.pharmacies.findIndex((p) => p._id === pharmacyId);
  if (idx === -1) throw new Error('Pharmacy not found.');

  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Pharmacy name is required.');

  const daysRaw = String(nearExpiryDays ?? '').trim();
  if (!/^\d+$/.test(daysRaw) || Number(daysRaw) < 1 || Number(daysRaw) > 365) {
    throw new Error('Expiry warning period must be a whole number between 1 and 365 days.');
  }

  db.pharmacies[idx] = {
    ...db.pharmacies[idx],
    name: cleanName,
    nearExpiryDays: Number(daysRaw),
  };
  saveDatabase(db);
  return db.pharmacies[idx];
}

export function addOrUpdateReorderItem(pharmacyId, item) {
  const db = loadDatabase();
  const existingIdx = db.reorderItems.findIndex(
    (r) => r.pharmacyId === pharmacyId && r.medicineId === item.medicineId && item.medicineId
  );

  if (existingIdx !== -1) {
    db.reorderItems[existingIdx] = { ...db.reorderItems[existingIdx], ...item };
    saveDatabase(db);
    return db.reorderItems[existingIdx];
  }

  const newItem = {
    _id: generateId('reo'),
    pharmacyId,
    ordered: false,
    ...item,
  };
  db.reorderItems.unshift(newItem);
  saveDatabase(db);
  return newItem;
}

export function toggleReorderOrdered(pharmacyId, reorderId) {
  const db = loadDatabase();
  const idx = db.reorderItems.findIndex((r) => r._id === reorderId && r.pharmacyId === pharmacyId);
  if (idx === -1) return;
  db.reorderItems[idx].ordered = !db.reorderItems[idx].ordered;
  saveDatabase(db);
}

export function removeReorderItem(pharmacyId, reorderId) {
  const db = loadDatabase();
  db.reorderItems = db.reorderItems.filter(
    (r) => !(r._id === reorderId && r.pharmacyId === pharmacyId)
  );
  saveDatabase(db);
}
