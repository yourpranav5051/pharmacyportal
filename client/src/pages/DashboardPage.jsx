import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { FefoBadge, StatusBadge } from '../components/StatusBadge';
import { formatDaysLeftLabel, formatDisplayDate } from '../utils/uiHelpers';

export default function DashboardPage({
  onOpenMedicineModal,
  onSelectMedicine,
  onAdjustStock,
}) {
  const { pharmacy, metrics, activeDate, actions, inFlightBatchIds, loading } = useApp();
  const navigate = useNavigate();
  const [alertTab, setAlertTab] = useState('expired');
  const [quickQuery, setQuickQuery] = useState('');

  const {
    counts,
    expiredBatches,
    nearExpiryBatches,
    lowStockMedicines,
    enrichedMedicines,
  } = metrics;

  const effectiveTab = useMemo(() => {
    if (alertTab === 'expired' && expiredBatches.length === 0 && nearExpiryBatches.length > 0) {
      return 'near_expiry';
    }
    return alertTab;
  }, [alertTab, expiredBatches.length, nearExpiryBatches.length]);

  const quickSearchResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return enrichedMedicines
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.strength.toLowerCase().includes(q) ||
          (m.batches || []).some((b) => b.batchNumber.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [quickQuery, enrichedMedicines]);

  const findMedicineById = (id) => enrichedMedicines.find((m) => m.id === id);

  return (
    <div className="space-y-6">
      {/* Top Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Pharmacy Overview
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-semibold">
              As of {formatDisplayDate(activeDate)}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {pharmacy?.name} · Expiry warning set to{' '}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="font-semibold text-teal-700 underline decoration-teal-300 underline-offset-2 cursor-pointer"
            >
              {pharmacy?.nearExpiryDays ?? 60} days
            </button>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/medicines')}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 shadow-2xs cursor-pointer"
          >
            All Medicines ({counts.totalMedicines})
          </button>
          <button
            type="button"
            onClick={onOpenMedicineModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Medicine
          </button>
        </div>
      </div>

      {/* Quick Counter Search */}
      <div className="relative">
        <div className="relative">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Quick counter lookup: search medicine name or batch number (e.g. Paracetamol, PARA-A-NEAR)..."
            className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>

        {quickSearchResults.length > 0 && (
          <div className="absolute z-20 mt-2 inset-x-0 bg-white rounded-2xl border border-slate-200 shadow-xl divide-y divide-slate-100 overflow-hidden">
            {quickSearchResults.map((med) => (
              <button
                key={med.id}
                type="button"
                onClick={() => {
                  setQuickQuery('');
                  onSelectMedicine(med.id);
                }}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 text-left cursor-pointer"
              >
                <div>
                  <span className="font-bold text-sm text-slate-900">{med.name}</span>{' '}
                  <span className="text-xs text-slate-500">
                    {med.strength} · {med.form}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {med.sellableStock} {med.unit}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3 Prominent Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setAlertTab('expired')}
          className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
            effectiveTab === 'expired'
              ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-200'
              : 'bg-white border-rose-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
              Expired Batches
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-700 tabular-nums">
            {counts.expiredBatches}
          </p>
          <p className="text-xs text-rose-600 mt-1">Excluded from sellable stock</p>
        </button>

        <button
          type="button"
          onClick={() => setAlertTab('near_expiry')}
          className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
            effectiveTab === 'near_expiry'
              ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200'
              : 'bg-white border-amber-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Near-Expiry Batches
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-amber-700 tabular-nums">
            {counts.nearExpiryBatches}
          </p>
          <p className="text-xs text-amber-700 mt-1">
            Within {pharmacy?.nearExpiryDays ?? 60} days · Prioritize FEFO
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAlertTab('low_stock')}
          className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
            effectiveTab === 'low_stock'
              ? 'bg-orange-50/70 border-orange-300 ring-2 ring-orange-200'
              : 'bg-white border-orange-200 hover:border-orange-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-orange-800">
              Low-Stock Medicines
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-orange-700 tabular-nums">
            {counts.lowStockMedicines}
          </p>
          <p className="text-xs text-orange-700 mt-1">At or below medicine threshold</p>
        </button>
      </div>

      {/* Attention Tabs & Lists */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="flex items-center gap-1 px-4 pt-3 border-b border-slate-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => setAlertTab('expired')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              effectiveTab === 'expired'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Expired ({expiredBatches.length})
          </button>
          <button
            type="button"
            onClick={() => setAlertTab('near_expiry')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              effectiveTab === 'near_expiry'
                ? 'border-amber-600 text-amber-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Near Expiry ({nearExpiryBatches.length})
          </button>
          <button
            type="button"
            onClick={() => setAlertTab('low_stock')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              effectiveTab === 'low_stock'
                ? 'border-orange-600 text-orange-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Low Stock ({lowStockMedicines.length})
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {loading && enrichedMedicines.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading pharmacy overview...</p>
          ) : (
            <>
              {effectiveTab === 'expired' && (
                <>
                  {expiredBatches.length === 0 ? (
                    <EmptyAlertState
                      title="No expired stock on shelf"
                      subtitle="Great job! No active batches are past their expiry date."
                    />
                  ) : (
                    <div className="space-y-3">
                      {expiredBatches.map((batch) => {
                        const isBusy = inFlightBatchIds.has(batch.id);
                        return (
                          <div
                            key={batch.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50/40 border border-rose-200"
                          >
                            <div
                              onClick={() => onSelectMedicine(batch.medicineId)}
                              className="cursor-pointer"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 text-sm">
                                  {batch.medicineName}{' '}
                                  <span className="font-medium text-slate-600">
                                    {batch.strength}
                                  </span>
                                </span>
                                <StatusBadge status={batch.status} size="xs" />
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                Batch{' '}
                                <span className="font-mono-code font-bold text-slate-800">
                                  {batch.batchNumber}
                                </span>{' '}
                                · Expired {formatDisplayDate(batch.expiryDate)} (
                                {formatDaysLeftLabel(batch.daysLeft, batch.status)})
                              </p>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3">
                              <span className="text-sm font-extrabold text-rose-700 tabular-nums">
                                {batch.quantity} {batch.unit}
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => actions.disposeExpiredBatch(batch)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove from Shelf
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {effectiveTab === 'near_expiry' && (
                <>
                  {nearExpiryBatches.length === 0 ? (
                    <EmptyAlertState
                      title="No near-expiry alerts"
                      subtitle={`No batches are expiring within ${pharmacy?.nearExpiryDays ?? 60} days.`}
                    />
                  ) : (
                    <div className="space-y-3">
                      {nearExpiryBatches.map((batch, index) => {
                        const med = findMedicineById(batch.medicineId);
                        return (
                          <div
                            key={batch.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/40 border border-amber-200"
                          >
                            <div
                              onClick={() => onSelectMedicine(batch.medicineId)}
                              className="cursor-pointer"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 text-sm">
                                  {batch.medicineName}{' '}
                                  <span className="font-medium text-slate-600">
                                    {batch.strength}
                                  </span>
                                </span>
                                <StatusBadge status={batch.status} size="xs" />
                                {index === 0 && <FefoBadge />}
                              </div>
                              <p className="text-xs text-slate-600 mt-1">
                                Batch{' '}
                                <span className="font-mono-code font-bold text-slate-800">
                                  {batch.batchNumber}
                                </span>{' '}
                                · Expires {formatDisplayDate(batch.expiryDate)} (
                                {formatDaysLeftLabel(batch.daysLeft, batch.status)})
                              </p>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3">
                              <span className="text-sm font-extrabold text-amber-900 tabular-nums">
                                {batch.quantity} {batch.unit}
                              </span>
                              {med && (
                                <button
                                  type="button"
                                  onClick={() => onAdjustStock(batch, med, 'reduce')}
                                  className="px-3 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#133258] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Dispense / Update
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {effectiveTab === 'low_stock' && (
                <>
                  {lowStockMedicines.length === 0 ? (
                    <EmptyAlertState
                      title="All medicines are well-stocked"
                      subtitle="Every medicine is above its configured low-stock threshold."
                    />
                  ) : (
                    <div className="space-y-3">
                      {lowStockMedicines.map((med) => (
                        <div
                          key={med.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-orange-50/40 border border-orange-200"
                        >
                          <div
                            onClick={() => onSelectMedicine(med.id)}
                            className="cursor-pointer"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">
                                {med.name}{' '}
                                <span className="font-medium text-slate-600">{med.strength}</span>
                              </span>
                              <StatusBadge status="LOW_STOCK" size="xs" />
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              Sellable stock:{' '}
                              <span className="font-bold text-orange-800 tabular-nums">
                                {med.sellableStock} {med.unit}
                              </span>{' '}
                              (Threshold: {med.lowStockThreshold})
                              {med.expiredStock > 0 && (
                                <span className="text-rose-600 font-medium">
                                  {' '}
                                  · {med.expiredStock} expired excluded
                                </span>
                              )}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectMedicine(med.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
                          >
                            <Package className="w-3.5 h-3.5" />
                            Manage Batches
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyAlertState({ title, subtitle }) {
  return (
    <div className="py-10 text-center">
      <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3 border border-emerald-200">
        <CheckCircle2 className="w-6 h-6" />
      </div>
      <p className="text-sm font-bold text-slate-800">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
    </div>
  );
}
