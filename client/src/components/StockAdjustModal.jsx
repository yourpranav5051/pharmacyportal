import { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, X } from 'lucide-react';
import { formatDisplayDate, validateStockChange } from '../utils/uiHelpers';
import { StatusBadge } from './StatusBadge';

const QUICK_AMOUNTS = [1, 2, 5, 10, 20];

export default function StockAdjustModal({
  isOpen,
  onClose,
  onConfirm,
  batch,
  medicine,
  initialMode = 'reduce',
}) {
  const [mode, setMode] = useState(initialMode);
  const [amount, setAmount] = useState('1');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setAmount('1');
    setError('');
    setSubmitting(false);
  }, [isOpen, initialMode, batch]);

  if (!isOpen || !batch || !medicine) return null;

  const preview = validateStockChange(batch.quantity, mode, amount, medicine.unit);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const parsed = Number(amount);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setError('Enter a valid whole number greater than 0.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onConfirm(batch.id, mode, parsed);
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to update stock');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-modal-title"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <h2 id="stock-modal-title" className="text-base font-bold text-slate-900">
              Update Batch Stock
            </h2>
            <p className="text-xs text-slate-500">
              {medicine.name} {medicine.strength} · Batch{' '}
              <span className="font-mono-code font-semibold text-slate-700">
                {batch.batchNumber}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div>
              <span className="text-xs text-slate-500 block">Current Batch Stock</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">
                {batch.quantity} {medicine.unit}
              </span>
            </div>
            <div className="text-right">
              <StatusBadge status={batch.status} size="xs" />
              <p className="text-[11px] text-slate-500 mt-1">
                Exp: {formatDisplayDate(batch.expiryDate)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setMode('reduce');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                mode === 'reduce'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" />
              Reduce (Sold)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('add');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                mode === 'add'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              Add Stock
            </button>
          </div>

          <div>
            <label
              htmlFor="stock-amount-input"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              Quantity ({medicine.unit})
            </label>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAmount(String(val));
                    setError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums border transition-colors cursor-pointer ${
                    Number(amount) === val
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {mode === 'reduce' ? `-${val}` : `+${val}`}
                </button>
              ))}
            </div>
            <input
              id="stock-amount-input"
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>

          {error || !preview.valid ? (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error || preview.error}
            </div>
          ) : (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-teal-50/80 border border-teal-200 text-xs">
              <span className="font-medium text-teal-900">New batch balance after update</span>
              <span className="font-extrabold text-sm text-teal-800 tabular-nums">
                {preview.nextQuantity} {medicine.unit}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1 pb-safe">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'reduce'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              {submitting
                ? 'Saving...'
                : mode === 'reduce'
                ? 'Confirm Reduction'
                : 'Confirm Addition'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
