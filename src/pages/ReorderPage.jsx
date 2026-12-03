import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadCSV } from '../utils/stockLogic';

export default function ReorderPage() {
  const { pharmacy, metrics, reorderItems, actions, activeDate, showToast } = useApp();
  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState('20');
  const [customUnit, setCustomUnit] = useState('strip');

  const lowStockMeds = metrics.lowStockMedicines;
  const missingLowStock = lowStockMeds.filter(
    (med) => !reorderItems.some((r) => r.medicineId === med._id)
  );

  const handleAddAllLowStock = () => {
    for (const med of missingLowStock) {
      actions.addReorderItem({
        medicineId: med._id,
        name: med.name,
        strength: med.strength,
        unit: med.unit,
        suggestedQty: Math.max(10, med.lowStockThreshold * 2 - med.sellableStock),
        note: `Sellable ${med.sellableStock} / Threshold ${med.lowStockThreshold}`,
      });
    }
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customName.trim()) return;
    actions.addReorderItem({
      medicineId: null,
      name: customName.trim(),
      strength: '',
      unit: customUnit,
      suggestedQty: Math.max(1, parseInt(customQty, 10) || 10),
      note: 'Added manually',
    });
    setCustomName('');
    setCustomQty('20');
  };

  const handleCopySummary = async () => {
    const pending = reorderItems.filter((r) => !r.ordered);
    const list = pending.length > 0 ? pending : reorderItems;
    if (list.length === 0) return;

    const text = [
      `Reorder List — ${pharmacy?.name} (${activeDate})`,
      ...list.map(
        (item, idx) =>
          `${idx + 1}. ${item.name} ${item.strength} — ${item.suggestedQty} ${item.unit}s`
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('Reorder list copied for supplier / WhatsApp');
    } catch {
      showToast('Could not access clipboard', 'error');
    }
  };

  const handleExport = () => {
    const headers = ['Medicine', 'Strength', 'Order Qty', 'Unit', 'Status', 'Note'];
    const rows = reorderItems.map((r) => [
      r.name,
      r.strength,
      r.suggestedQty,
      r.unit,
      r.ordered ? 'Ordered' : 'Pending',
      r.note,
    ]);
    downloadCSV(`medstock-reorder-${activeDate}.csv`, headers, rows);
    showToast('Reorder list CSV downloaded');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Reorder List</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Prepare supplier orders from low-stock alerts or add items manually
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={reorderItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            Copy Text
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={reorderItems.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Auto-suggest banner for low stock medicines */}
      {missingLowStock.length > 0 && (
        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-orange-950">
                {missingLowStock.length} low-stock medicine(s) not yet on your reorder list
              </p>
              <p className="text-xs text-orange-800 mt-0.5">
                {missingLowStock.map((m) => `${m.name} ${m.strength}`).join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddAllLowStock}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            + Add All Low-Stock
          </button>
        </div>
      )}

      {/* Quick Manual Add */}
      <form
        onSubmit={handleAddCustom}
        className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-2.5 shadow-2xs"
      >
        <input
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="Add custom medicine to order (e.g., Vitamin D3 60K)..."
          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
        />
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="1"
            value={customQty}
            onChange={(e) => setCustomQty(e.target.value)}
            className="w-24 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
          <select
            value={customUnit}
            onChange={(e) => setCustomUnit(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="strip">strip</option>
            <option value="bottle">bottle</option>
            <option value="box">box</option>
            <option value="vial">vial</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#133258] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </form>

      {/* Reorder Items */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100">
        {reorderItems.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingCart className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">Reorder list is empty</p>
            <p className="text-xs text-slate-500 mt-1">
              Add low-stock medicines from the dashboard or add items above.
            </p>
          </div>
        ) : (
          reorderItems.map((item) => (
            <div
              key={item._id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                item.ordered ? 'bg-slate-50/70 opacity-75' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => actions.toggleReorder(item._id)}
                  className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                    item.ordered
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 hover:border-teal-600'
                  }`}
                  aria-label="Mark ordered"
                >
                  {item.ordered && <Check className="w-4 h-4" />}
                </button>
                <div>
                  <p
                    className={`text-sm font-bold ${
                      item.ordered ? 'line-through text-slate-500' : 'text-slate-900'
                    }`}
                  >
                    {item.name} {item.strength}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    value={item.suggestedQty}
                    onChange={(e) =>
                      actions.addReorderItem({
                        ...item,
                        suggestedQty: Math.max(1, parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm font-bold tabular-nums text-right"
                  />
                  <span className="text-xs text-slate-500">{item.unit}s</span>
                </div>
                <button
                  type="button"
                  onClick={() => actions.deleteReorder(item._id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label="Remove reorder item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
