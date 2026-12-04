import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  api,
  clearSession,
  getStoredSession,
  saveSession,
  setUnauthorizedHandler,
} from '../api/client';
import { getTodayDateString } from '../utils/uiHelpers';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());
  const [medicines, setMedicines] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [inFlightBatchIds, setInFlightBatchIds] = useState(() => new Set());
  const inFlightRef = useRef(new Set());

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

  const logout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null, pharmacy: null });
    setMedicines([]);
    setDashboard(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshData = useCallback(async () => {
    const { token } = getStoredSession();
    if (!token) return;
    setLoading(true);
    try {
      const [dashRes, medsRes] = await Promise.all([
        api.getDashboard(),
        api.listMedicines(''),
      ]);
      setDashboard(dashRes);
      setMedicines(medsRes.medicines || []);
    } catch (err) {
      if (err.status !== 401) {
        showToast(err.message || 'Failed to sync inventory', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (session.token) {
      refreshData();
    }
  }, [session.token, refreshData]);

  const login = useCallback(
    async (email, password) => {
      const result = await api.login({ email: email.trim(), password });
      const next = { token: result.token, user: result.user, pharmacy: result.pharmacy };
      saveSession(next);
      setSession(next);
      showToast(`Welcome back, ${result.user.name}`);
      return next;
    },
    [showToast]
  );

  const registerPharmacy = useCallback(
    async ({ pharmacyName, userName, email, password, nearExpiryDays }) => {
      const parsedWarn = Number(nearExpiryDays);
      const result = await api.register({
        pharmacyName: pharmacyName.trim(),
        name: userName.trim(),
        email: email.trim(),
        password,
        nearExpiryDays: Number.isInteger(parsedWarn) ? parsedWarn : 60,
      });
      const next = { token: result.token, user: result.user, pharmacy: result.pharmacy };
      saveSession(next);
      setSession(next);
      showToast(`Created ${result.pharmacy.name} workspace`);
      return next;
    },
    [showToast]
  );

  const actions = useMemo(
    () => ({
      addMedicine: async (input) => {
        const created = await api.createMedicine(input);
        await refreshData();
        showToast(`Added ${created.name} ${created.strength}`);
        return created;
      },
      editMedicine: async (medicineId, input) => {
        const updated = await api.updateMedicine(medicineId, input);
        await refreshData();
        showToast(`Updated ${updated.name}`);
        return updated;
      },
      removeMedicine: async (medicineId, name) => {
        await api.deleteMedicine(medicineId);
        await refreshData();
        showToast(`Deleted ${name}`, 'info');
      },
      addBatch: async (medicineId, input) => {
        const created = await api.createBatch(medicineId, input);
        await refreshData();
        showToast(`Added batch ${created.batchNumber}`);
        return created;
      },
      editBatch: async (batchId, input) => {
        const updated = await api.updateBatch(batchId, input);
        await refreshData();
        showToast(`Updated batch ${updated.batchNumber}`);
        return updated;
      },
      adjustStock: async (batchId, action, amount) => {
        if (inFlightRef.current.has(batchId)) return null;
        inFlightRef.current.add(batchId);
        setInFlightBatchIds(new Set(inFlightRef.current));
        try {
          const updated = await api.adjustBatchStock(batchId, action, amount);
          await refreshData();
          showToast(
            action === 'add'
              ? `Added ${amount} to ${updated.batchNumber}`
              : `Reduced ${amount} from ${updated.batchNumber}`
          );
          return updated;
        } finally {
          inFlightRef.current.delete(batchId);
          setInFlightBatchIds(new Set(inFlightRef.current));
        }
      },
      disposeExpiredBatch: async (batch) => {
        if (!batch || batch.quantity <= 0) return null;
        if (inFlightRef.current.has(batch.id)) return null;
        inFlightRef.current.add(batch.id);
        setInFlightBatchIds(new Set(inFlightRef.current));
        try {
          const updated = await api.adjustBatchStock(batch.id, 'reduce', batch.quantity);
          await refreshData();
          showToast(`Removed expired batch ${updated.batchNumber} from shelf`, 'info');
          return updated;
        } finally {
          inFlightRef.current.delete(batch.id);
          setInFlightBatchIds(new Set(inFlightRef.current));
        }
      },
      saveSettings: async ({ nearExpiryDays }) => {
        const updated = await api.updateSettings(Number(nearExpiryDays));
        setSession((prev) => {
          if (!prev.token) return prev;
          const next = {
            ...prev,
            pharmacy: {
              ...prev.pharmacy,
              name: updated.pharmacyName,
              nearExpiryDays: updated.nearExpiryDays,
            },
          };
          saveSession(next);
          return next;
        });
        await refreshData();
        showToast('Pharmacy settings updated');
        return updated;
      },
    }),
    [refreshData, showToast]
  );

  const metrics = useMemo(() => {
    const counts = dashboard?.counts || {
      expiredBatchesCount: 0,
      nearExpiryBatchesCount: 0,
      lowStockMedicinesCount: 0,
      totalMedicinesCount: medicines.length,
    };
    return {
      counts: {
        expiredBatches: counts.expiredBatchesCount,
        nearExpiryBatches: counts.nearExpiryBatchesCount,
        lowStockMedicines: counts.lowStockMedicinesCount,
        totalMedicines: counts.totalMedicinesCount,
      },
      expiredBatches: dashboard?.expiredBatches || [],
      nearExpiryBatches: dashboard?.nearExpiryBatches || [],
      lowStockMedicines: dashboard?.lowStockMedicines || [],
      enrichedMedicines: medicines,
    };
  }, [dashboard, medicines]);

  return (
    <AppContext.Provider
      value={{
        session: session.token ? session : null,
        isAuthenticated: Boolean(session.token),
        user: session.user,
        pharmacy: session.pharmacy,
        medicines,
        metrics,
        activeDate: getTodayDateString(),
        loading,
        inFlightBatchIds,
        toasts,
        dismissToast,
        showToast,
        refreshData,
        login,
        registerPharmacy,
        logout,
        actions,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated } = useApp();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
