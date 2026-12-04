import { useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import BatchModal from './components/BatchModal';
import Layout from './components/Layout';
import MedicineDetailDrawer from './components/MedicineDetailDrawer';
import MedicineModal from './components/MedicineModal';
import StockAdjustModal from './components/StockAdjustModal';
import { AppProvider, ProtectedRoute, useApp } from './context/AppContext';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import MedicinesPage from './pages/MedicinesPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

function MedStockWorkspace() {
  const { medicines, actions, showToast } = useApp();
  const [selectedMedicineId, setSelectedMedicineId] = useState(null);

  const [medicineModal, setMedicineModal] = useState({ open: false, medicine: null });
  const [batchModal, setBatchModal] = useState({ open: false, medicine: null, batch: null });
  const [stockModal, setStockModal] = useState({
    open: false,
    batch: null,
    medicine: null,
    mode: 'reduce',
  });

  const selectedMedicine = useMemo(
    () => medicines.find((m) => m.id === selectedMedicineId) || null,
    [medicines, selectedMedicineId]
  );

  const handleSaveMedicine = async (cleaned) => {
    if (medicineModal.medicine) {
      await actions.editMedicine(medicineModal.medicine.id, cleaned);
    } else {
      const created = await actions.addMedicine(cleaned);
      setSelectedMedicineId(created.id);
    }
  };

  const handleDeleteMedicine = async (med) => {
    if (!window.confirm(`Delete "${med.name} ${med.strength}" and all its batches?`)) {
      return;
    }
    try {
      await actions.removeMedicine(med.id, med.name);
      setSelectedMedicineId(null);
    } catch (err) {
      showToast(err.message || 'Unable to delete medicine', 'error');
    }
  };

  const handleSaveBatch = async (cleaned) => {
    if (batchModal.batch) {
      await actions.editBatch(batchModal.batch.id, cleaned);
    } else {
      await actions.addBatch(batchModal.medicine.id, cleaned);
    }
  };

  const handleQuickReduceOne = async (batch) => {
    try {
      await actions.adjustStock(batch.id, 'reduce', 1);
    } catch (err) {
      showToast(err.message || 'Unable to reduce stock', 'error');
    }
  };

  const handleOpenStockModal = (batch, medicine, mode = 'reduce') => {
    setStockModal({ open: true, batch, medicine, mode });
  };

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/"
            element={
              <DashboardPage
                onOpenMedicineModal={() => setMedicineModal({ open: true, medicine: null })}
                onSelectMedicine={setSelectedMedicineId}
                onAdjustStock={handleOpenStockModal}
              />
            }
          />
          <Route
            path="/medicines"
            element={
              <MedicinesPage
                onOpenMedicineModal={() => setMedicineModal({ open: true, medicine: null })}
                onSelectMedicine={setSelectedMedicineId}
                onAddBatch={(med) => setBatchModal({ open: true, medicine: med, batch: null })}
                onQuickReduceOne={handleQuickReduceOne}
              />
            }
          />
          <Route
            path="/reports"
            element={<ReportsPage onSelectMedicine={setSelectedMedicineId} />}
          />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <MedicineDetailDrawer
        medicine={selectedMedicine}
        onClose={() => setSelectedMedicineId(null)}
        onEditMedicine={(med) => setMedicineModal({ open: true, medicine: med })}
        onDeleteMedicine={handleDeleteMedicine}
        onAddBatch={(med) => setBatchModal({ open: true, medicine: med, batch: null })}
        onEditBatch={(batch, med) => setBatchModal({ open: true, medicine: med, batch })}
        onAdjustStock={handleOpenStockModal}
        onQuickReduceOne={handleQuickReduceOne}
        onDisposeExpired={async (batch) => {
          try {
            await actions.disposeExpiredBatch(batch);
          } catch (err) {
            showToast(err.message || 'Unable to dispose expired batch', 'error');
          }
        }}
      />

      <MedicineModal
        isOpen={medicineModal.open}
        initialMedicine={medicineModal.medicine}
        onClose={() => setMedicineModal({ open: false, medicine: null })}
        onSave={handleSaveMedicine}
      />

      <BatchModal
        isOpen={batchModal.open}
        medicine={batchModal.medicine}
        initialBatch={batchModal.batch}
        onClose={() => setBatchModal({ open: false, medicine: null, batch: null })}
        onSave={handleSaveBatch}
      />

      <StockAdjustModal
        isOpen={stockModal.open}
        batch={stockModal.batch}
        medicine={stockModal.medicine}
        initialMode={stockModal.mode}
        onClose={() =>
          setStockModal({ open: false, batch: null, medicine: null, mode: 'reduce' })
        }
        onConfirm={actions.adjustStock}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <MedStockWorkspace />
      </AppProvider>
    </BrowserRouter>
  );
}
