import React, { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, X } from 'lucide-react';
import { formatDisplayDate, validateStockChange } from '../utils/stockLogic';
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
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setAmount('1');
    setNote('');
    setError('');
    setSubmitting(false);
  }, [isOpen, initialMode, batch]);

  if (!isOpen || !batch || !medicine) return null;

  const preview = validateStockChange(batch.quantity, mode, amount, `${medicine.unit}s`);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!preview.valid) {
      setError(preview.error);
      return;
    }
    setSubmitting(true);
    try {
      onConfirm(batch._id, mode, Number(amount), note);
      onClose();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">Update Batch Stock</h2>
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
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Batch snapshot */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Current Batch Stock</p>
              <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                {batch.quantity}{' '}
                <span className="text-sm font-medium text-slate-500">{medicine.unit}s</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Exp {formatDisplayDate(batch.expiryDate)}
              </p>
            </div>
            <StatusBadge status={batch.status} />
          </div>

          {/* Action toggle */}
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

          {/* Quick-tap presets */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Quantity ({medicine.unit}s)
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'reduce' ? 'e.g., Counter sale, damaged pack' : 'e.g., Supplier top-up'
              }
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>

          {/* Resulting stock preview or error */}
          {error || !preview.valid ? (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error || preview.error}
            </div>
          ) : (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-teal-50/80 border border-teal-200 text-xs">
              <span className="font-medium text-teal-900">New batch balance after update</span>
              <span className="font-extrabold text-sm text-teal-800 tabular-nums">
                {preview.nextQuantity} {medicine.unit}s
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!preview.valid || submitting}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'reduce'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              {mode === 'reduce' ? 'Confirm Reduction' : 'Confirm Addition'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
