import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import BatchDrawer from '../components/BatchDrawer';
import MedicineModal from '../components/MedicineModal';
import { LowStockBadge } from '../components/StatusBadge';

export default function MedicinesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedMedicineId, setSelectedMedicineId] = useState(
    () => searchParams.get('medicineId') || null
  );
  const [medicineModal, setMedicineModal] = useState(null); // { initialMedicine: obj | null }

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listMedicines(debouncedSearch);
      setMedicines(res.medicines || []);
    } catch (err) {
      setError(err.message || 'Failed to load medicines');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const openDrawer = (id) => {
    setSelectedMedicineId(id);
    setSearchParams({ medicineId: id });
  };

  const closeDrawer = () => {
    setSelectedMedicineId(null);
    setSearchParams({});
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medicines &amp; Batches</h1>
          <p className="text-sm text-slate-500">
            Click any medicine to manage FEFO batches and adjust stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMedicineModal({ initialMedicine: null })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Medicine
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <label htmlFor="med-search" className="sr-only">
          Search medicines
        </label>
        <input
          id="med-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search medicines by name..."
          className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading medicines...</p>
      ) : medicines.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No medicines found. Click &ldquo;Add Medicine&rdquo; to create one.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Medicine</th>
                <th className="px-5 py-3">Form</th>
                <th className="px-5 py-3">Sellable Stock</th>
                <th className="px-5 py-3">Batches</th>
                <th className="px-5 py-3">Earliest Expiry</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {medicines.map((med) => (
                <tr
                  key={med.id}
                  onClick={() => openDrawer(med.id)}
                  className="cursor-pointer hover:bg-blue-50/40"
                >
                  <td className="px-5 py-3">
                    <div className="font-semibold text-blue-700">{med.name}</div>
                    <div className="text-xs text-slate-500">{med.strength}</div>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{med.form}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {med.sellableStock} {med.unit}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{med.batchCount}</td>
                  <td className="px-5 py-3 text-slate-600">{med.earliestExpiryDate || '—'}</td>
                  <td className="px-5 py-3">
                    {med.isLowStock ? (
                      <LowStockBadge isLowStock />
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        IN STOCK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedMedicineId && (
        <BatchDrawer
          medicineId={selectedMedicineId}
          onClose={closeDrawer}
          onInventoryChanged={loadMedicines}
          onEditMedicine={(med) => setMedicineModal({ initialMedicine: med })}
        />
      )}

      {medicineModal && (
        <MedicineModal
          initialMedicine={medicineModal.initialMedicine}
          onClose={() => setMedicineModal(null)}
          saveMedicine={(payload) =>
            medicineModal.initialMedicine
              ? api.updateMedicine(medicineModal.initialMedicine.id, payload)
              : api.createMedicine(payload)
          }
          onSaved={(saved) => {
            setMedicineModal(null);
            loadMedicines();
            openDrawer(saved.id);
          }}
        />
      )}
    </section>
  );
}
