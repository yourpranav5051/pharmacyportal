import React, { useMemo, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MedicinesPage from './pages/MedicinesPage';
import ReportsPage from './pages/ReportsPage';
import ReorderPage from './pages/ReorderPage';
import SettingsPage from './pages/SettingsPage';
import MedicineModal from './components/MedicineModal';
import BatchModal from './components/BatchModal';
import StockAdjustModal from './components/StockAdjustModal';
import MedicineDetailDrawer from './components/MedicineDetailDrawer';

function MedStockWorkspace() {
  const { session, medicines, actions, showToast } = useApp();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedMedicineId, setSelectedMedicineId] = useState(null);

  // Modals state
  const [medicineModal, setMedicineModal] = useState({ open: false, medicine: null });
  const [batchModal, setBatchModal] = useState({ open: false, medicine: null, batch: null });
  const [stockModal, setStockModal] = useState({
    open: false,
    batch: null,
    medicine: null,
    mode: 'reduce',
  });

  const selectedMedicine = useMemo(
    () => medicines.find((m) => m._id === selectedMedicineId) || null,
    [medicines, selectedMedicineId]
  );

  if (!session) {
    return <LoginPage />;
  }

  const handleSaveMedicine = (cleaned) => {
    if (medicineModal.medicine) {
      actions.editMedicine(medicineModal.medicine._id, cleaned);
    } else {
      const created = actions.addMedicine(cleaned);
      setSelectedMedicineId(created._id);
    }
  };

  const handleDeleteMedicine = (med) => {
    if (!window.confirm(`Delete "${med.name} ${med.strength}" and all its batches?`)) {
      return;
    }
    actions.removeMedicine(med._id, med.name);
    setSelectedMedicineId(null);
  };

  const handleSaveBatch = (formState) => {
    if (batchModal.batch) {
      actions.editBatch(batchModal.batch._id, formState);
    } else {
      actions.addBatch(batchModal.medicine._id, formState);
    }
  };

  const handleQuickReduceOne = (batch) => {
    try {
      actions.adjustStock(batch._id, 'reduce', 1, 'Quick dispense (-1)');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOpenStockModal = (batch, medicine, mode = 'reduce') => {
    setStockModal({ open: true, batch, medicine, mode });
  };

  return (
    <Layout activeTab={activeTab} onNavigate={setActiveTab}>
      {activeTab === 'dashboard' && (
        <DashboardPage
          onOpenMedicineModal={() => setMedicineModal({ open: true, medicine: null })}
          onSelectMedicine={setSelectedMedicineId}
          onNavigate={setActiveTab}
          onAdjustStock={handleOpenStockModal}
        />
      )}

      {activeTab === 'medicines' && (
        <MedicinesPage
          onOpenMedicineModal={() => setMedicineModal({ open: true, medicine: null })}
          onSelectMedicine={setSelectedMedicineId}
          onAddBatch={(med) => setBatchModal({ open: true, medicine: med, batch: null })}
          onQuickReduceOne={handleQuickReduceOne}
        />
      )}

      {activeTab === 'reports' && <ReportsPage onSelectMedicine={setSelectedMedicineId} />}

      {activeTab === 'reorder' && <ReorderPage />}

      {activeTab === 'settings' && <SettingsPage />}

      {/* Slide-over Medicine & FEFO Batch Detail Drawer */}
      <MedicineDetailDrawer
        medicine={selectedMedicine}
        onClose={() => setSelectedMedicineId(null)}
        onEditMedicine={(med) => setMedicineModal({ open: true, medicine: med })}
        onDeleteMedicine={handleDeleteMedicine}
        onAddBatch={(med) => setBatchModal({ open: true, medicine: med, batch: null })}
        onEditBatch={(batch, med) => setBatchModal({ open: true, medicine: med, batch })}
        onAdjustStock={handleOpenStockModal}
        onQuickReduceOne={handleQuickReduceOne}
        onDisposeExpired={(batch) => actions.disposeExpiredBatch(batch._id)}
        onAddToReorder={(med) =>
          actions.addReorderItem({
            medicineId: med._id,
            name: med.name,
            strength: med.strength,
            unit: med.unit,
            suggestedQty: Math.max(10, med.lowStockThreshold * 2 - med.sellableStock),
            note: `Sellable ${med.sellableStock} / Threshold ${med.lowStockThreshold}`,
          })
        }
      />

      {/* Modals */}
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
        onClose={() => setStockModal({ open: false, batch: null, medicine: null, mode: 'reduce' })}
        onConfirm={actions.adjustStock}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MedStockWorkspace />
    </AppProvider>
  );
}
