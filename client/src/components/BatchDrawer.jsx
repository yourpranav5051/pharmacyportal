import { useCallback, useEffect, useState } from 'react';
import { Minus, Pencil, Plus, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { LowStockBadge, StatusBadge } from './StatusBadge';

function formatDaysLeft(daysLeft, status) {
  if (status === 'EMPTY') return 'Empty';
  if (daysLeft < 0) return `${Math.abs(daysLeft)}d overdue`;
  if (daysLeft === 0) return 'Expires today';
  return `${daysLeft}d left`;
}

export default function BatchDrawer({ medicineId, onClose, onEditMedicine, onInventoryChanged }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Add batch form state
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [batchNumber, setBatchNumber] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [expiryDate, setExpiryDate] = useState('');
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [batchFieldErrors, setBatchFieldErrors] = useState({});

  // Quick stock adjustment state (prevents double clicks per batch)
  const [amountsByBatch, setAmountsByBatch] = useState({});
  const [inFlightBatchIds, setInFlightBatchIds] = useState(() => new Set());
  const [stockError, setStockError] = useState('');

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.getMedicineBatches(medicineId);
      setDetail(data);
    } catch (err) {
      setLoadError(err.message || 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }, [medicineId]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAddBatch = async (e) => {
    e.preventDefault();
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      setBatchFieldErrors({ quantity: 'Quantity must be an integer >= 0' });
      return;
    }

    setBatchSubmitting(true);
    setBatchError('');
    setBatchFieldErrors({});
    try {
      await api.createBatch(medicineId, {
        batchNumber: batchNumber.trim(),
        quantity: parsedQty,
        expiryDate,
      });
      setBatchNumber('');
      setQuantity('0');
      setExpiryDate('');
      setShowAddBatch(false);
      await loadBatches();
      onInventoryChanged();
    } catch (err) {
      if (err instanceof ApiError) {
        setBatchError(err.message);
        setBatchFieldErrors(err.fieldErrors || {});
      } else {
        setBatchError('Unable to add batch');
      }
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleAdjustStock = async (batch, action) => {
    if (inFlightBatchIds.has(batch.id)) return;
    const rawAmount = amountsByBatch[batch.id] ?? '1';
    const amount = Number(rawAmount);
    if (!Number.isInteger(amount) || amount <= 0) {
      setStockError('Adjustment amount must be a positive whole number.');
      return;
    }

    setStockError('');
    setInFlightBatchIds((prev) => {
      const next = new Set(prev);
      next.add(batch.id);
      return next;
    });

    try {
      await api.adjustBatchStock(batch.id, action, amount);
      await loadBatches();
      onInventoryChanged();
    } catch (err) {
      setStockError(err.message || 'Failed to adjust stock');
    } finally {
      setInFlightBatchIds((prev) => {
        const next = new Set(prev);
        next.delete(batch.id);
        return next;
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Medicine batches"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          {detail?.medicine ? (
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">{detail.medicine.name}</h2>
                <LowStockBadge isLowStock={detail.medicine.isLowStock} />
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                {detail.medicine.strength} · {detail.medicine.form} · Sellable stock:{' '}
                <strong className="text-slate-900">
                  {detail.medicine.sellableStock} {detail.medicine.unit}
                </strong>{' '}
                (threshold {detail.medicine.lowStockThreshold})
              </p>
            </div>
          ) : (
            <h2 className="text-lg font-semibold text-slate-900">Medicine Batches</h2>
          )}

          <div className="flex items-center gap-2">
            {detail?.medicine && (
              <button
                type="button"
                onClick={() => onEditMedicine(detail.medicine)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loadError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {loadError}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Batches (FEFO order)
            </h3>
            <button
              type="button"
              onClick={() => {
                setBatchError('');
                setBatchFieldErrors({});
                setShowAddBatch((s) => !s);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              {showAddBatch ? 'Close form' : 'Add Batch'}
            </button>
          </div>

          {showAddBatch && (
            <form
              onSubmit={handleAddBatch}
              className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="new-batch-number" className="block text-xs font-medium text-slate-700">
                    Batch number
                  </label>
                  <input
                    id="new-batch-number"
                    type="text"
                    maxLength={60}
                    placeholder="e.g. B-2026-01"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                  {batchFieldErrors.batchNumber && (
                    <p className="mt-1 text-xs text-red-600">{batchFieldErrors.batchNumber}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-batch-qty" className="block text-xs font-medium text-slate-700">
                    Quantity
                  </label>
                  <input
                    id="new-batch-qty"
                    type="number"
                    min="0"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                  {batchFieldErrors.quantity && (
                    <p className="mt-1 text-xs text-red-600">{batchFieldErrors.quantity}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-batch-expiry" className="block text-xs font-medium text-slate-700">
                    Expiry date
                  </label>
                  <input
                    id="new-batch-expiry"
                    type="date"
                    min="2000-01-01"
                    max="2100-12-31"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                  {batchFieldErrors.expiryDate && (
                    <p className="mt-1 text-xs text-red-600">{batchFieldErrors.expiryDate}</p>
                  )}
                </div>
              </div>

              {batchError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {batchError}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={batchSubmitting}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {batchSubmitting ? 'Adding...' : 'Save Batch'}
                </button>
              </div>
            </form>
          )}

          {stockError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {stockError}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500">Loading batches...</p>
          ) : !detail || detail.batches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No batches recorded for this medicine yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Batch #</th>
                    <th className="px-4 py-3">Expiry</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3 text-right">Adjust Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {detail.batches.map((batch) => {
                    const isBusy = inFlightBatchIds.has(batch.id);
                    const amountVal = amountsByBatch[batch.id] ?? '1';
                    return (
                      <tr key={batch.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {batch.batchNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-900">{batch.expiryDate}</div>
                          <div className="text-xs text-slate-500">
                            {formatDaysLeft(batch.daysLeft, batch.status)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={batch.status} />
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {batch.quantity}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              min="1"
                              step="1"
                              aria-label={`Adjustment amount for ${batch.batchNumber}`}
                              value={amountVal}
                              onChange={(e) =>
                                setAmountsByBatch((prev) => ({
                                  ...prev,
                                  [batch.id]: e.target.value,
                                }))
                              }
                              className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center text-xs focus:border-blue-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdjustStock(batch, 'reduce')}
                              title="Reduce stock"
                              aria-label={`Reduce stock for ${batch.batchNumber}`}
                              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdjustStock(batch, 'add')}
                              title="Add stock"
                              aria-label={`Add stock for ${batch.batchNumber}`}
                              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
