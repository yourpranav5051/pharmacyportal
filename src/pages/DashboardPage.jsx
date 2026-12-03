import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDaysLeftLabel, formatDisplayDate } from '../utils/stockLogic';
import { FefoBadge, StatusBadge } from '../components/StatusBadge';

export default function DashboardPage({
  onOpenMedicineModal,
  onSelectMedicine,
  onNavigate,
  onAdjustStock,
}) {
  const { pharmacy, metrics, activeDate, actions } = useApp();
  const [alertTab, setAlertTab] = useState('near_expiry'); // 'expired' | 'near_expiry' | 'low_stock'
  const [quickQuery, setQuickQuery] = useState('');

  const {
    counts,
    expiredBatches,
    nearExpiryBatches,
    lowStockMedicines,
    enrichedMedicines,
  } = metrics;

  // Automatically default to 'expired' if there are expired batches and user hasn't switched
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
          m.batches.some((b) => b.batchNumber.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [quickQuery, enrichedMedicines]);

  const findMedicineById = (id) => enrichedMedicines.find((m) => m._id === id);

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
              onClick={() => onNavigate('settings')}
              className="font-semibold text-teal-700 underline decoration-teal-300 underline-offset-2 cursor-pointer"
            >
              {pharmacy?.nearExpiryDays} days
            </button>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('medicines')}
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
            placeholder="Quick counter lookup: search medicine name or batch number (e.g. Paracetamol, PCM-A1042)..."
            className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>

        {quickSearchResults.length > 0 && (
          <div className="absolute z-20 mt-2 inset-x-0 bg-white rounded-2xl border border-slate-200 shadow-xl divide-y divide-slate-100 overflow-hidden">
            {quickSearchResults.map((med) => (
              <button
                key={med._id}
                type="button"
                onClick={() => {
                  setQuickQuery('');
                  onSelectMedicine(med._id);
                }}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 text-left cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {med.name}{' '}
                    <span className="font-medium text-slate-500">{med.strength}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Sellable: <span className="font-semibold text-slate-700">{med.sellableStock} {med.unit}s</span> ·{' '}
                    {med.batches.length} batch(es)
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-teal-600" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setAlertTab('expired')}
          className={`text-left p-4 sm:p-5 rounded-2xl bg-white border transition-all cursor-pointer ${
            effectiveTab === 'expired'
              ? 'border-rose-400 ring-2 ring-rose-500/15 shadow-sm'
              : 'border-slate-200 hover:border-rose-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Expired
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 tabular-nums mt-2">
            {counts.expiredBatches}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {counts.totalExpiredUnits} units excluded from stock
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAlertTab('near_expiry')}
          className={`text-left p-4 sm:p-5 rounded-2xl bg-white border transition-all cursor-pointer ${
            effectiveTab === 'near_expiry'
              ? 'border-amber-400 ring-2 ring-amber-500/15 shadow-sm'
              : 'border-slate-200 hover:border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Near Expiry
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums mt-2">
            {counts.nearExpiryBatches}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Within next {pharmacy?.nearExpiryDays} days
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAlertTab('low_stock')}
          className={`text-left p-4 sm:p-5 rounded-2xl bg-white border transition-all cursor-pointer ${
            effectiveTab === 'low_stock'
              ? 'border-orange-400 ring-2 ring-orange-500/15 shadow-sm'
              : 'border-slate-200 hover:border-orange-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Low Stock
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-orange-600 tabular-nums mt-2">
            {counts.lowStockMedicines}
          </p>
          <p className="text-xs text-slate-500 mt-1">Medicines to reorder</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('medicines')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Sellable Units
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {counts.totalSellableUnits}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {counts.totalMedicines} medicines
          </p>
        </button>
      </div>

      {/* Actionable Alert Queues */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-3 sm:pb-0">
            <button
              type="button"
              onClick={() => setAlertTab('expired')}
              className={`px-3.5 py-2 rounded-xl sm:rounded-b-none sm:border-b-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                effectiveTab === 'expired'
                  ? 'bg-rose-50 sm:bg-transparent text-rose-700 sm:border-rose-600'
                  : 'text-slate-500 hover:text-slate-800 sm:border-transparent'
              }`}
            >
              Expired ({expiredBatches.length})
            </button>
            <button
              type="button"
              onClick={() => setAlertTab('near_expiry')}
              className={`px-3.5 py-2 rounded-xl sm:rounded-b-none sm:border-b-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                effectiveTab === 'near_expiry'
                  ? 'bg-amber-50 sm:bg-transparent text-amber-800 sm:border-amber-500'
                  : 'text-slate-500 hover:text-slate-800 sm:border-transparent'
              }`}
            >
              Near Expiry ({nearExpiryBatches.length})
            </button>
            <button
              type="button"
              onClick={() => setAlertTab('low_stock')}
              className={`px-3.5 py-2 rounded-xl sm:rounded-b-none sm:border-b-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                effectiveTab === 'low_stock'
                  ? 'bg-orange-50 sm:bg-transparent text-orange-700 sm:border-orange-500'
                  : 'text-slate-500 hover:text-slate-800 sm:border-transparent'
              }`}
            >
              Low Stock ({lowStockMedicines.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 pb-2 cursor-pointer"
          >
            Open Full Reports
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {effectiveTab === 'expired' && (
            <>
              {expiredBatches.length === 0 ? (
                <EmptyAlertState
                  title="No expired stock on shelves"
                  subtitle="Every active batch has an expiry date on or after today."
                />
              ) : (
                <div className="space-y-3">
                  {expiredBatches.map((batch) => (
                    <div
                      key={batch._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50/50 border border-rose-200"
                    >
                      <div
                        onClick={() => onSelectMedicine(batch.medicineId)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm">
                            {batch.medicineName}{' '}
                            <span className="font-medium text-slate-600">
                              {batch.medicineStrength}
                            </span>
                          </span>
                          <StatusBadge status={batch.status} size="xs" />
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          Batch{' '}
                          <span className="font-mono-code font-semibold text-slate-800">
                            {batch.batchNumber}
                          </span>{' '}
                          · Expired {formatDisplayDate(batch.expiryDate)} (
                          <span className="font-semibold text-rose-700">
                            {formatDaysLeftLabel(batch.daysLeft, batch.status)}
                          </span>
                          )
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span className="text-sm font-extrabold text-rose-700 tabular-nums">
                          {batch.quantity} {batch.medicineUnit}s
                        </span>
                        <button
                          type="button"
                          onClick={() => actions.disposeExpiredBatch(batch._id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-2xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove from Shelf
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {effectiveTab === 'near_expiry' && (
            <>
              {nearExpiryBatches.length === 0 ? (
                <EmptyAlertState
                  title="No batches near expiry"
                  subtitle={`No active batches expire within the next ${pharmacy?.nearExpiryDays} days.`}
                />
              ) : (
                <div className="space-y-3">
                  {nearExpiryBatches.map((batch) => {
                    const med = findMedicineById(batch.medicineId);
                    const isFefo = med?.earliestSellableBatch?._id === batch._id;
                    return (
                      <div
                        key={batch._id}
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
                                {batch.medicineStrength}
                              </span>
                            </span>
                            <StatusBadge status={batch.status} size="xs" />
                            {isFefo && <FefoBadge />}
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            Batch{' '}
                            <span className="font-mono-code font-semibold text-slate-800">
                              {batch.batchNumber}
                            </span>{' '}
                            · Exp {formatDisplayDate(batch.expiryDate)} ·{' '}
                            <span className="font-semibold text-amber-800">
                              {formatDaysLeftLabel(batch.daysLeft, batch.status)}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                            {batch.quantity} {batch.medicineUnit}s
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAdjustStock(batch, med, 'reduce')}
                              className="px-3 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#133258] text-white text-xs font-semibold cursor-pointer"
                            >
                              Dispense / Update
                            </button>
                          </div>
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
                      key={med._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-orange-50/40 border border-orange-200"
                    >
                      <div
                        onClick={() => onSelectMedicine(med._id)}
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
                            {med.sellableStock} {med.unit}s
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

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectMedicine(med._id)}
                          className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          View Batches
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            actions.addReorderItem({
                              medicineId: med._id,
                              name: med.name,
                              strength: med.strength,
                              unit: med.unit,
                              suggestedQty: Math.max(
                                10,
                                med.lowStockThreshold * 2 - med.sellableStock
                              ),
                              note: `Sellable ${med.sellableStock} / Threshold ${med.lowStockThreshold}`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Add to Reorder
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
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
