import React, { useEffect, useState } from 'react';
import { Layers, X } from 'lucide-react';
import { getTodayDateString } from '../utils/stockLogic';

export default function BatchModal({
  isOpen,
  onClose,
  onSave,
  medicine,
  initialBatch = null,
}) {
  const [formState, setFormState] = useState({
    batchNumber: '',
    quantity: '',
    expiryDate: '',
    supplier: '',
    receivedDate: getTodayDateString(),
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialBatch) {
      setFormState({
        batchNumber: initialBatch.batchNumber || '',
        quantity: String(initialBatch.quantity ?? ''),
        expiryDate: initialBatch.expiryDate || '',
        supplier: initialBatch.supplier || '',
        receivedDate: initialBatch.receivedDate || '',
      });
    } else {
      setFormState({
        batchNumber: '',
        quantity: '',
        expiryDate: '',
        supplier: '',
        receivedDate: getTodayDateString(),
      });
    }
    setErrors({});
  }, [isOpen, initialBatch]);

  if (!isOpen || !medicine) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      onSave(formState);
      onClose();
    } catch (err) {
      setErrors(err.fieldErrors || { general: err.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-50 bg-[#0B1F3A]/10 text-[#0B1F3A] flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {initialBatch ? 'Edit Batch' : 'Add Delivery Batch'}
              </h2>
              <p className="text-xs text-slate-500">
                {medicine.name} {medicine.strength} ({medicine.unit})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errors.general && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {errors.general}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Batch Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formState.batchNumber}
              onChange={(e) => setFormState({ ...formState, batchNumber: e.target.value })}
              placeholder="e.g., PCM-A1042"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-code focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              autoFocus
            />
            {errors.batchNumber && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{errors.batchNumber}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Quantity ({medicine.unit}s) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={formState.quantity}
                onChange={(e) => setFormState({ ...formState, quantity: e.target.value })}
                placeholder="40"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{errors.quantity}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Expiry Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={formState.expiryDate}
                onChange={(e) => setFormState({ ...formState, expiryDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.expiryDate && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{errors.expiryDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Supplier (optional)
              </label>
              <input
                type="text"
                value={formState.supplier}
                onChange={(e) => setFormState({ ...formState, supplier: e.target.value })}
                placeholder="e.g., MedLine Distributors"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Received Date (optional)
              </label>
              <input
                type="date"
                value={formState.receivedDate}
                onChange={(e) => setFormState({ ...formState, receivedDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.receivedDate && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{errors.receivedDate}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer"
            >
              {initialBatch ? 'Update Batch' : 'Save Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
