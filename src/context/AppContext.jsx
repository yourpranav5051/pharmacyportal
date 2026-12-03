import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  addOrUpdateReorderItem,
  adjustBatchStock,
  clearExpiredBatch,
  createBatch,
  createMedicine,
  deleteMedicine,
  getPharmacyData,
  loadSession,
  loginUser,
  registerPharmacyAccount,
  removeReorderItem,
  resetDatabase,
  saveSession,
  toggleReorderOrdered,
  updateBatchDetails,
  updateMedicine,
  updatePharmacySettings,
} from '../services/storageService';
import { calculateDashboardMetrics, getTodayDateString } from '../utils/stockLogic';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [session, setSession] = useState(() => loadSession());
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState([]);
  // Reference date defaults to today, with optional QA preview date override if needed
  const [simulatedDate, setSimulatedDate] = useState(null);
  // Prevents rapid double-clicks from executing duplicate mutations (Section 10 test #4)
  const actionLockRef = useRef(false);

  const bump = useCallback(() => setRevision((r) => r + 1), []);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const withActionLock = useCallback((fn) => {
    if (actionLockRef.current) return null;
    actionLockRef.current = true;
    try {
      return fn();
    } finally {
      setTimeout(() => {
        actionLockRef.current = false;
      }, 220);
    }
  }, []);

  const login = useCallback(
    (email, password) => {
      const nextSession = loginUser(email, password);
      setSession(nextSession);
      bump();
      showToast(`Welcome back, ${nextSession.user.name}`);
      return nextSession;
    },
    [bump, showToast]
  );

  const registerPharmacy = useCallback(
    (payload) => {
      const nextSession = registerPharmacyAccount(payload);
      setSession(nextSession);
      bump();
      showToast(`Created ${nextSession.pharmacy.name} workspace`);
      return nextSession;
    },
    [bump, showToast]
  );

  const logout = useCallback(() => {
    saveSession(null);
    setSession(null);
    setSimulatedDate(null);
  }, []);

  const pharmacyId = session?.pharmacy?._id || null;
  const activeDate = simulatedDate || getTodayDateString();

  const pharmacyState = useMemo(() => {
    if (!pharmacyId) {
      return {
        pharmacy: null,
        medicines: [],
        batches: [],
        movements: [],
        reorderItems: [],
        metrics: null,
      };
    }
    const data = getPharmacyData(pharmacyId);
    const warnDays = data.pharmacy?.nearExpiryDays ?? 60;
    const metrics = calculateDashboardMetrics(data.medicines, data.batches, warnDays, activeDate);
    return { ...data, metrics };
  }, [pharmacyId, revision, activeDate]);

  const actions = useMemo(
    () => ({
      addMedicine: (input) => {
        const created = createMedicine(pharmacyId, input);
        bump();
        showToast(`Added ${created.name} ${created.strength}`);
        return created;
      },
      editMedicine: (medicineId, input) => {
        const updated = updateMedicine(pharmacyId, medicineId, input);
        bump();
        showToast(`Updated ${updated.name}`);
        return updated;
      },
      removeMedicine: (medicineId, name) => {
        deleteMedicine(pharmacyId, medicineId);
        bump();
        showToast(`Deleted ${name}`, 'info');
      },
      addBatch: (medicineId, input) => {
        const created = createBatch(pharmacyId, medicineId, input, session?.user?.name);
        bump();
        showToast(`Added batch ${created.batchNumber}`);
        return created;
      },
      editBatch: (batchId, input) => {
        const updated = updateBatchDetails(pharmacyId, batchId, input);
        bump();
        showToast(`Updated batch ${updated.batchNumber}`);
        return updated;
      },
      adjustStock: (batchId, action, amount, note) =>
        withActionLock(() => {
          const updated = adjustBatchStock(
            pharmacyId,
            batchId,
            action,
            amount,
            note,
            session?.user?.name
          );
          bump();
          showToast(
            action === 'add'
              ? `Added ${amount} to ${updated.batchNumber}`
              : `Reduced ${amount} from ${updated.batchNumber}`
          );
          return updated;
        }),
      disposeExpiredBatch: (batchId) =>
        withActionLock(() => {
          const updated = clearExpiredBatch(pharmacyId, batchId, session?.user?.name);
          bump();
          showToast(`Removed expired batch ${updated.batchNumber} from shelf`, 'info');
          return updated;
        }),
      saveSettings: (payload) => {
        const updatedPharmacy = updatePharmacySettings(pharmacyId, payload);
        setSession((prev) => (prev ? { ...prev, pharmacy: updatedPharmacy } : prev));
        bump();
        showToast('Pharmacy settings updated');
        return updatedPharmacy;
      },
      addReorderItem: (item) => {
        addOrUpdateReorderItem(pharmacyId, item);
        bump();
        showToast(`Added ${item.name} to reorder list`);
      },
      toggleReorder: (reorderId) => {
        toggleReorderOrdered(pharmacyId, reorderId);
        bump();
      },
      deleteReorder: (reorderId) => {
        removeReorderItem(pharmacyId, reorderId);
        bump();
      },
      resetAllDemoData: () => {
        resetDatabase();
        const refreshed = loadSession();
        if (refreshed) {
          setSession(refreshed);
        }
        setSimulatedDate(null);
        bump();
        showToast('Demo data restored to defaults', 'info');
      },
    }),
    [pharmacyId, session, bump, showToast, withActionLock]
  );

  const value = {
    session,
    user: session?.user || null,
    pharmacy: pharmacyState.pharmacy || session?.pharmacy || null,
    medicines: pharmacyState.metrics?.enrichedMedicines || [],
    rawMedicines: pharmacyState.medicines,
    batches: pharmacyState.batches,
    movements: pharmacyState.movements,
    reorderItems: pharmacyState.reorderItems,
    metrics: pharmacyState.metrics,
    activeDate,
    simulatedDate,
    setSimulatedDate,
    toasts,
    dismissToast,
    showToast,
    login,
    registerPharmacy,
    logout,
    actions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
