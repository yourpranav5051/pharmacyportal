import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ApiError } from '../api/client';

export default function MedicineModal({ initialMedicine, onClose, onSaved, saveMedicine }) {
  const isEdit = Boolean(initialMedicine);
  const [name, setName] = useState(initialMedicine?.name || '');
  const [strength, setStrength] = useState(initialMedicine?.strength || '');
  const [form, setForm] = useState(initialMedicine?.form || '');
  const [unit, setUnit] = useState(initialMedicine?.unit || '');
  const [lowStockThreshold, setLowStockThreshold] = useState(
    initialMedicine ? String(initialMedicine.lowStockThreshold) : '10'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const threshold = Number(lowStockThreshold);
    if (!Number.isInteger(threshold) || threshold < 0) {
      setFieldErrors({ lowStockThreshold: 'Threshold must be a whole number >= 0' });
      return;
    }

    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const saved = await saveMedicine({
        name: name.trim(),
        strength: strength.trim(),
        form: form.trim(),
        unit: unit.trim(),
        lowStockThreshold: threshold,
      });
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors || {});
      } else {
        setError('Unable to save medicine');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="medicine-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="medicine-modal-title" className="text-lg font-semibold text-slate-900">
            {isEdit ? 'Edit Medicine' : 'Add Medicine'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="med-name" className="block text-sm font-medium text-slate-700">
              Medicine name
            </label>
            <input
              id="med-name"
              type="text"
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              autoFocus
              required
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="med-strength" className="block text-sm font-medium text-slate-700">
                Strength
              </label>
              <input
                id="med-strength"
                type="text"
                maxLength={50}
                placeholder="e.g. 500mg"
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
              {fieldErrors.strength && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.strength}</p>
              )}
            </div>

            <div>
              <label htmlFor="med-form" className="block text-sm font-medium text-slate-700">
                Form
              </label>
              <input
                id="med-form"
                type="text"
                maxLength={50}
                placeholder="e.g. Tablet"
                value={form}
                onChange={(e) => setForm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
              {fieldErrors.form && <p className="mt-1 text-xs text-red-600">{fieldErrors.form}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="med-unit" className="block text-sm font-medium text-slate-700">
                Unit
              </label>
              <input
                id="med-unit"
                type="text"
                maxLength={30}
                placeholder="e.g. tablets"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
              {fieldErrors.unit && <p className="mt-1 text-xs text-red-600">{fieldErrors.unit}</p>}
            </div>

            <div>
              <label htmlFor="med-threshold" className="block text-sm font-medium text-slate-700">
                Low-stock threshold
              </label>
              <input
                id="med-threshold"
                type="number"
                min="0"
                step="1"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
              {fieldErrors.lowStockThreshold && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.lowStockThreshold}</p>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Add medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
