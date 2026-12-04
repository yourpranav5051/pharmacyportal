import { useEffect, useState } from 'react';
import { Layers, X } from 'lucide-react';
import { validateBatchInput } from '../utils/uiHelpers';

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
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialBatch) {
      setFormState({
        batchNumber: initialBatch.batchNumber || '',
        quantity: String(initialBatch.quantity ?? ''),
        expiryDate: initialBatch.expiryDate || '',
      });
    } else {
      setFormState({
        batchNumber: '',
        quantity: '',
        expiryDate: '',
      });
    }
    setErrors({});
    setSubmitting(false);
  }, [isOpen, initialBatch]);

  if (!isOpen || !medicine) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const check = validateBatchInput(formState);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await onSave(check.cleaned);
      onClose();
    } catch (err) {
      setErrors(
        err.fieldErrors && Object.keys(err.fieldErrors).length > 0
          ? err.fieldErrors
          : { general: err.message || 'Unable to save batch' }
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-modal-title"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 id="batch-modal-title" className="text-base font-bold text-slate-900">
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
            disabled={submitting}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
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
            <label
              htmlFor="batch-number-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Batch Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="batch-number-input"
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
              <label
                htmlFor="batch-qty-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Quantity ({medicine.unit}) <span className="text-rose-500">*</span>
              </label>
              <input
                id="batch-qty-input"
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
              <label
                htmlFor="batch-expiry-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Expiry Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="batch-expiry-input"
                type="date"
                min="2000-01-01"
                max="2100-12-31"
                value={formState.expiryDate}
                onChange={(e) => setFormState({ ...formState, expiryDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.expiryDate && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{errors.expiryDate}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 pb-safe">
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
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : initialBatch ? 'Update Batch' : 'Save Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
