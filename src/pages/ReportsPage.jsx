import React, { useState } from 'react';
import { Download, History, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BATCH_STATUS,
  downloadCSV,
  formatDaysLeftLabel,
  formatDisplayDate,
} from '../utils/stockLogic';
import { StatusBadge } from '../components/StatusBadge';

export default function ReportsPage({ onSelectMedicine }) {
  const { pharmacy, metrics, movements, activeDate, showToast } = useApp();
  const [tab, setTab] = useState('inventory'); // 'inventory' | 'expiry' | 'history'

  const { enrichedMedicines, expiredBatches, nearExpiryBatches, counts } = metrics;
  const expiryReportRows = [...expiredBatches, ...nearExpiryBatches];

  const handleExportCSV = () => {
    if (tab === 'inventory') {
      const headers = [
        'Medicine',
        'Strength',
        'Form',
        'Unit',
        'Batch Number',
        'Quantity',
        'Expiry Date',
        'Days Left',
        'Batch Status',
        'Medicine Sellable Stock',
        'Low Stock Threshold',
        'Low Stock Flag',
      ];
      const rows = [];
      for (const med of enrichedMedicines) {
        if (med.batches.length === 0) {
          rows.push([
            med.name,
            med.strength,
            med.form,
            med.unit,
            'NO BATCH',
            0,
            '',
            '',
            'EMPTY',
            med.sellableStock,
            med.lowStockThreshold,
            med.isLowStock ? 'LOW' : 'OK',
          ]);
        } else {
          for (const b of med.batches) {
            rows.push([
              med.name,
              med.strength,
              med.form,
              med.unit,
              b.batchNumber,
              b.quantity,
              b.expiryDate,
              b.daysLeft,
              b.status,
              med.sellableStock,
              med.lowStockThreshold,
              med.isLowStock ? 'LOW' : 'OK',
            ]);
          }
        }
      }
      downloadCSV(`medstock-inventory-${activeDate}.csv`, headers, rows);
      showToast('Inventory report CSV downloaded');
    } else if (tab === 'expiry') {
      const headers = [
        'Medicine',
        'Strength',
        'Batch Number',
        'Quantity',
        'Unit',
        'Expiry Date',
        'Days Left',
        'Status',
        'Recommended Action',
      ];
      const rows = expiryReportRows.map((b) => [
        b.medicineName,
        b.medicineStrength,
        b.batchNumber,
        b.quantity,
        b.medicineUnit,
        b.expiryDate,
        b.daysLeft,
        b.status,
        b.status === BATCH_STATUS.EXPIRED ? 'Remove from shelf' : 'Sell first (FEFO)',
      ]);
      downloadCSV(`medstock-expiry-report-${activeDate}.csv`, headers, rows);
      showToast('Expiry report CSV downloaded');
    } else {
      const headers = ['Timestamp', 'Medicine', 'Batch', 'Action', 'Delta', 'New Qty', 'User', 'Note'];
      const rows = movements.map((m) => [
        m.timestamp,
        m.medicineName,
        m.batchNumber,
        m.action,
        m.delta,
        m.newQty,
        m.userName,
        m.note,
      ]);
      downloadCSV(`medstock-stock-history-${activeDate}.csv`, headers, rows);
      showToast('Stock movement history CSV downloaded');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Reports & Audit Log
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {pharmacy?.name} · Totals synchronized as of {formatDisplayDate(activeDate)}
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
        <button
          type="button"
          onClick={() => setTab('inventory')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
            tab === 'inventory'
              ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
          }`}
        >
          Inventory Report ({counts.totalMedicines} medicines)
        </button>
        <button
          type="button"
          onClick={() => setTab('expiry')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
            tab === 'expiry'
              ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
          }`}
        >
          Expiry Report ({expiryReportRows.length} batches)
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
            tab === 'history'
              ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Stock Movement Log ({movements.length})
        </button>
      </div>

      {/* Report Summary Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Medicines</p>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {counts.totalMedicines}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Sellable Units</p>
          <p className="text-xl font-extrabold text-teal-700 tabular-nums mt-0.5">
            {counts.totalSellableUnits}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Expired Batches</p>
          <p className="text-xl font-extrabold text-rose-600 tabular-nums mt-0.5">
            {counts.expiredBatches}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Near-Expiry Batches</p>
          <p className="text-xl font-extrabold text-amber-600 tabular-nums mt-0.5">
            {counts.nearExpiryBatches}
          </p>
        </div>
      </div>

      {/* Report Content */}
      {tab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4">Batch Status</th>
                  <th className="py-3 px-4">Sellable Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrichedMedicines.flatMap((med) =>
                  med.batches.length === 0
                    ? [
                        <tr
                          key={med._id}
                          onClick={() => onSelectMedicine(med._id)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {med.name} <span className="font-normal text-slate-500">{med.strength}</span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400">—</td>
                          <td className="py-3 px-4 tabular-nums">0</td>
                          <td className="py-3 px-4 text-xs text-slate-400">—</td>
                          <td className="py-3 px-4">
                            <StatusBadge status={BATCH_STATUS.EMPTY} size="xs" />
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums text-orange-700">
                            0 {med.unit}s (Low)
                          </td>
                        </tr>,
                      ]
                    : med.batches.map((b, idx) => (
                        <tr
                          key={b._id}
                          onClick={() => onSelectMedicine(med._id)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {idx === 0 ? (
                              <>
                                {med.name}{' '}
                                <span className="font-normal text-slate-500">{med.strength}</span>
                              </>
                            ) : (
                              <span className="text-slate-400 text-xs pl-3">↳ {med.name}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-code text-xs font-semibold text-slate-700">
                            {b.batchNumber}
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums">
                            {b.quantity}{' '}
                            <span className="text-xs font-normal text-slate-500">{med.unit}s</span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            {formatDisplayDate(b.expiryDate)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={b.status} size="xs" />
                          </td>
                          <td className="py-3 px-4 text-xs font-bold tabular-nums">
                            {idx === 0 ? (
                              <span className={med.isLowStock ? 'text-orange-700' : 'text-slate-800'}>
                                {med.sellableStock} {med.unit}s {med.isLowStock ? '(Low)' : ''}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'expiry' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {expiryReportRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No expired or near-expiry batches found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Medicine</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4">Quantity</th>
                    <th className="py-3 px-4">Expiry Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiryReportRows.map((b) => (
                    <tr
                      key={b._id}
                      onClick={() => onSelectMedicine(b.medicineId)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {b.medicineName}{' '}
                        <span className="font-normal text-slate-500">{b.medicineStrength}</span>
                      </td>
                      <td className="py-3 px-4 font-mono-code text-xs font-semibold text-slate-700">
                        {b.batchNumber}
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums">
                        {b.quantity}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          {b.medicineUnit}s
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold text-slate-800">
                          {formatDisplayDate(b.expiryDate)}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {formatDaysLeftLabel(b.daysLeft, b.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={b.status} size="xs" />
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {b.status === BATCH_STATUS.EXPIRED ? (
                          <span className="text-rose-700">Remove from shelf</span>
                        ) : (
                          <span className="text-amber-800">Prioritize sale (FEFO)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100">
          {movements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No stock additions or reductions recorded yet.
            </div>
          ) : (
            movements.map((m) => (
              <div
                key={m._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {m.medicineName}{' '}
                    <span className="font-mono-code text-xs font-semibold text-slate-500">
                      ({m.batchNumber})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {m.note} · By <span className="font-medium text-slate-700">{m.userName}</span> ·{' '}
                    {new Date(m.timestamp).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums ${
                      m.delta > 0
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {m.previousQty} → <strong className="text-slate-900">{m.newQty}</strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
