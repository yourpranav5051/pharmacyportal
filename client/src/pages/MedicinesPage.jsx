import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Layers, Minus, Plus, Search, X } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { BATCH_STATUS, formatDaysLeftLabel, formatDisplayDate } from '../utils/uiHelpers';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'expired', label: 'Has Expired' },
  { id: 'near_expiry', label: 'Near Expiry' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'ok', label: 'Healthy' },
];

export default function MedicinesPage({
  onOpenMedicineModal,
  onSelectMedicine,
  onAddBatch,
  onQuickReduceOne,
}) {
  const { medicines: allMedicines, inFlightBatchIds } = useApp();
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      api
        .listMedicines(q)
        .then((res) => {
          if (active) setSearchResults(res.medicines || []);
        })
        .catch(() => {
          // Keep current list on transient search errors
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, allMedicines]);

  const sourceList = search.trim() && searchResults !== null ? searchResults : allMedicines;

  const filtered = useMemo(() => {
    return sourceList.filter((med) => {
      if (filter === 'expired' && med.expiredBatchesCount === 0) return false;
      if (filter === 'near_expiry' && med.nearExpiryBatchesCount === 0) return false;
      if (filter === 'low_stock' && !med.isLowStock) return false;
      if (
        filter === 'ok' &&
        (med.expiredBatchesCount > 0 || med.nearExpiryBatchesCount > 0 || med.isLowStock)
      ) {
        return false;
      }
      return true;
    });
  }, [sourceList, filter]);

  const getEarliestSellableBatch = (med) =>
    (med.batches || []).find((b) => b.quantity > 0 && b.status !== BATCH_STATUS.EXPIRED) || null;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Medicines &amp; Batches
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tap any medicine to view all batches (FEFO order) or adjust stock
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenMedicineModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Medicine
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-2xs">
        <div className="relative">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <label htmlFor="medicines-search-input" className="sr-only">
            Search medicines
          </label>
          <input
            id="medicines-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by medicine name..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                filter === item.id
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p className="text-sm font-bold text-slate-800">No matching medicines found</p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search filter or add a new medicine.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile / Tablet Card Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 md:hidden">
            {filtered.map((med) => {
              const earliest = getEarliestSellableBatch(med);
              const isBusy = earliest ? inFlightBatchIds.has(earliest.id) : false;

              return (
                <div
                  key={med.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3"
                >
                  <div
                    onClick={() => onSelectMedicine(med.id)}
                    className="flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 truncate">
                        {med.name}{' '}
                        <span className="font-medium text-slate-500">{med.strength}</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {med.form} · {med.batchCount} batch(es)
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="text-[11px] text-slate-500 block">Sellable Stock</span>
                      <span
                        className={`text-lg font-extrabold tabular-nums ${
                          med.isLowStock ? 'text-orange-700' : 'text-slate-900'
                        }`}
                      >
                        {med.sellableStock} {med.unit}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {med.expiredBatchesCount > 0 && (
                        <StatusBadge status={BATCH_STATUS.EXPIRED} size="xs" />
                      )}
                      {med.nearExpiryBatchesCount > 0 && (
                        <StatusBadge status={BATCH_STATUS.NEAR_EXPIRY} size="xs" />
                      )}
                      {med.isLowStock && <StatusBadge status="LOW_STOCK" size="xs" />}
                      {med.expiredBatchesCount === 0 &&
                        med.nearExpiryBatchesCount === 0 &&
                        !med.isLowStock && <StatusBadge status={BATCH_STATUS.OK} size="xs" />}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    {earliest ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onQuickReduceOne(earliest)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Minus className="w-3.5 h-3.5" />1 ({earliest.batchNumber})
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">No sellable batch</span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAddBatch(med)}
                        className="px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-semibold cursor-pointer"
                      >
                        + Batch
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectMedicine(med.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Medicine</th>
                    <th className="py-3.5 px-4">Sellable Stock</th>
                    <th className="py-3.5 px-4">Earliest Expiry (FEFO)</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((med) => {
                    const earliest = getEarliestSellableBatch(med);
                    const isBusy = earliest ? inFlightBatchIds.has(earliest.id) : false;

                    return (
                      <tr key={med.id} className="hover:bg-slate-50/70 transition-colors">
                        <td
                          onClick={() => onSelectMedicine(med.id)}
                          className="py-3.5 px-5 cursor-pointer"
                        >
                          <p className="font-bold text-slate-900">
                            {med.name}{' '}
                            <span className="font-semibold text-slate-500">{med.strength}</span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {med.form} · {med.batchCount} batch(es) · Min threshold:{' '}
                            {med.lowStockThreshold}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`text-base font-extrabold tabular-nums ${
                              med.isLowStock ? 'text-orange-700' : 'text-slate-900'
                            }`}
                          >
                            {med.sellableStock}
                          </span>{' '}
                          <span className="text-xs text-slate-500">{med.unit}</span>
                          {med.expiredStock > 0 && (
                            <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
                              +{med.expiredStock} expired (excluded)
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {earliest ? (
                            <div>
                              <p className="font-semibold text-slate-800 text-xs">
                                {formatDisplayDate(earliest.expiryDate)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                <span className="font-mono-code">{earliest.batchNumber}</span> ·{' '}
                                {formatDaysLeftLabel(earliest.daysLeft, earliest.status)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">No sellable batches</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center flex-wrap gap-1.5">
                            {med.expiredBatchesCount > 0 && (
                              <StatusBadge status={BATCH_STATUS.EXPIRED} size="xs" />
                            )}
                            {med.nearExpiryBatchesCount > 0 && (
                              <StatusBadge status={BATCH_STATUS.NEAR_EXPIRY} size="xs" />
                            )}
                            {med.isLowStock && <StatusBadge status="LOW_STOCK" size="xs" />}
                            {med.expiredBatchesCount === 0 &&
                              med.nearExpiryBatchesCount === 0 &&
                              !med.isLowStock && <StatusBadge status={BATCH_STATUS.OK} size="xs" />}
                          </div>
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {earliest && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onQuickReduceOne(earliest)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                title={`Dispense 1 from ${earliest.batchNumber}`}
                              >
                                <Minus className="w-3.5 h-3.5" />1
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onAddBatch(med)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Batch
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectMedicine(med.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1F3A] hover:bg-[#133258] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              Manage
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
