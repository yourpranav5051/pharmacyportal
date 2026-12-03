import React, { useEffect, useState } from 'react';
import { Pill, X } from 'lucide-react';
import { validateMedicineInput } from '../utils/stockLogic';

const FORM_OPTIONS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Ointment',
  'Drops',
  'Powder',
  'Inhaler',
];

const UNIT_OPTIONS = ['strip', 'bottle', 'vial', 'box', 'tube', 'sachet', 'pack', 'tablet'];

export default function MedicineModal({ isOpen, onClose, onSave, initialMedicine = null }) {
  const [formState, setFormState] = useState({
    name: '',
    strength: '',
    form: 'Tablet',
    unit: 'strip',
    lowStockThreshold: '30',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialMedicine) {
      setFormState({
        name: initialMedicine.name || '',
        strength: initialMedicine.strength || '',
        form: initialMedicine.form || 'Tablet',
        unit: initialMedicine.unit || 'strip',
        lowStockThreshold: String(initialMedicine.lowStockThreshold ?? 30),
      });
    } else {
      setFormState({
        name: '',
        strength: '',
        form: 'Tablet',
        unit: 'strip',
        lowStockThreshold: '30',
      });
    }
    setErrors({});
  }, [isOpen, initialMedicine]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const check = validateMedicineInput(formState);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    try {
      onSave(check.cleaned);
      onClose();
    } catch (err) {
      setErrors(err.fieldErrors || { form: err.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {initialMedicine ? 'Edit Medicine' : 'Add New Medicine'}
              </h2>
              <p className="text-xs text-slate-500">
                Define product details & low-stock alert threshold
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errors.form && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {errors.form}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Medicine Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              placeholder="e.g., Paracetamol"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              autoFocus
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Strength / Pack Size <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formState.strength}
                onChange={(e) => setFormState({ ...formState, strength: e.target.value })}
                placeholder="e.g., 500 mg or 100 ml"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.strength && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{errors.strength}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Low-Stock Threshold <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={formState.lowStockThreshold}
                onChange={(e) =>
                  setFormState({ ...formState, lowStockThreshold: e.target.value })
                }
                placeholder="50"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              {errors.lowStockThreshold && (
                <p className="mt-1 text-xs text-rose-600 font-medium">
                  {errors.lowStockThreshold}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Dosage Form
              </label>
              <select
                value={formState.form}
                onChange={(e) => setFormState({ ...formState, form: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              >
                {FORM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Counting Unit
              </label>
              <select
                value={formState.unit}
                onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              >
                {UNIT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            MedStock alerts when <span className="font-semibold text-slate-800">sellable stock</span>{' '}
            (excluding expired batches) is at or below{' '}
            <span className="font-semibold text-slate-800">
              {formState.lowStockThreshold || 0} {formState.unit}s
            </span>
            .
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition-colors cursor-pointer"
            >
              {initialMedicine ? 'Save Changes' : 'Save Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
