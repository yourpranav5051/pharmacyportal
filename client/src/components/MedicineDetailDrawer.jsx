import {
  AlertTriangle,
  Edit3,
  Layers,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BATCH_STATUS, formatDaysLeftLabel, formatDisplayDate } from '../utils/uiHelpers';
import { FefoBadge, StatusBadge } from './StatusBadge';

export default function MedicineDetailDrawer({
  medicine,
  onClose,
  onEditMedicine,
  onDeleteMedicine,
  onAddBatch,
  onEditBatch,
  onAdjustStock,
  onQuickReduceOne,
  onDisposeExpired,
}) {
  const { inFlightBatchIds } = useApp();

  if (!medicine) return null;

  const batches = medicine.batches || [];
  const firstSellableId = batches.find(
    (b) => b.quantity > 0 && b.status !== BATCH_STATUS.EXPIRED
  )?.id;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className="relative z-10 w-full sm:max-w-xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200"
        role="dialog"
        aria-modal="true"
        aria-label={`${medicine.name} details`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-[#0B1F3A] text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold truncate">{medicine.name}</h2>
              <span className="px-2 py-0.5 rounded-md bg-white/15 text-xs font-semibold">
                {medicine.strength}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              {medicine.form} · Counted in {medicine.unit} · Low-stock threshold:{' '}
              <span className="font-semibold text-white">{medicine.lowStockThreshold}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close detail view"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5 p-4 bg-slate-50 border-b border-slate-200">
          <div className="p-3 rounded-xl bg-white border border-slate-200">
            <p className="text-[11px] font-medium text-slate-500">Sellable Stock</p>
            <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
              {medicine.sellableStock}{' '}
              <span className="text-xs font-medium text-slate-500">{medicine.unit}</span>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200">
            <p className="text-[11px] font-medium text-slate-500">Expired (Excluded)</p>
            <p
              className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                medicine.expiredStock > 0 ? 'text-rose-600' : 'text-slate-400'
              }`}
            >
              {medicine.expiredStock}{' '}
              <span className="text-xs font-medium text-slate-500">{medicine.unit}</span>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200">
            <p className="text-[11px] font-medium text-slate-500">Stock Status</p>
            <div className="mt-1">
              {medicine.isLowStock ? (
                <StatusBadge status="LOW_STOCK" size="xs" />
              ) : (
                <StatusBadge status={BATCH_STATUS.OK} size="xs" />
              )}
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-white">
          <button
            type="button"
            onClick={() => onEditMedicine(medicine)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Medicine
          </button>

          <button
            type="button"
            onClick={() => onAddBatch(medicine)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Batch
          </button>
        </div>

        {/* Batch List (FEFO Ordered) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F7FA]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Batches ({batches.length}) · FEFO Order
            </span>
          </div>

          {batches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">No batches added yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Click &ldquo;Add Batch&rdquo; to record your first delivery batch.
              </p>
            </div>
          ) : (
            batches.map((batch) => {
              const isFefo = batch.id === firstSellableId;
              const isExpired = batch.status === BATCH_STATUS.EXPIRED;
              const isEmpty = batch.status === BATCH_STATUS.EMPTY;
              const isBusy = inFlightBatchIds.has(batch.id);

              return (
                <div
                  key={batch.id}
                  className={`bg-white rounded-2xl border p-4 transition-all ${
                    isExpired
                      ? 'border-rose-200 bg-rose-50/30'
                      : isFefo
                      ? 'border-teal-300 shadow-xs'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-code text-sm font-bold text-slate-900">
                          {batch.batchNumber}
                        </span>
                        <StatusBadge status={batch.status} size="xs" />
                        {isFefo && <FefoBadge />}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Expires{' '}
                        <span className="font-semibold text-slate-800">
                          {formatDisplayDate(batch.expiryDate)}
                        </span>{' '}
                        ·{' '}
                        <span
                          className={
                            isExpired
                              ? 'text-rose-600 font-semibold'
                              : batch.status === BATCH_STATUS.NEAR_EXPIRY
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-500'
                          }
                        >
                          {formatDaysLeftLabel(batch.daysLeft, batch.status)}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                        {batch.quantity}
                      </p>
                      <p className="text-[11px] text-slate-500">{medicine.unit}</p>
                    </div>
                  </div>

                  {/* Quick Stock Controls */}
                  <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      {!isExpired && !isEmpty && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onQuickReduceOne(batch)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Quick dispense 1 unit"
                        >
                          <Minus className="w-3.5 h-3.5" />1
                        </button>
                      )}
                      {!isExpired && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onAdjustStock(batch, medicine, isEmpty ? 'add' : 'reduce')
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] hover:bg-[#133258] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isEmpty ? 'Restock Batch' : 'Add / Reduce Stock'}
                        </button>
                      )}
                      {isExpired && batch.quantity > 0 && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDisposeExpired(batch)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Remove from Shelf (Set 0)
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditBatch(batch, medicine)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Delete */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-between pb-safe">
          <button
            type="button"
            onClick={() => onDeleteMedicine(medicine)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Medicine
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
