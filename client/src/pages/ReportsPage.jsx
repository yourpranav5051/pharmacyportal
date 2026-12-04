import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { formatDaysLeftLabel, formatDisplayDate } from '../utils/uiHelpers';

export default function ReportsPage({ onSelectMedicine }) {
  const { pharmacy, activeDate } = useApp();
  const [tab, setTab] = useState('inventory');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [inventoryData, setInventoryData] = useState(null);
  const [expiryData, setExpiryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([api.getInventoryReport(), api.getExpiryReport()])
      .then(([inv, exp]) => {
        if (!active) return;
        setInventoryData(inv);
        setExpiryData(exp);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load reports');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pharmacy?.nearExpiryDays]);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setStatusFilter('ALL');
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading reports...</p>;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  const filterOptions =
    tab === 'inventory'
      ? ['ALL', 'EXPIRED', 'NEAR EXPIRY', 'OK']
      : ['ALL', 'EXPIRED', 'NEAR EXPIRY'];

  const expiryRows = (expiryData?.batches || []).filter((b) =>
    statusFilter === 'ALL' ? true : b.status === statusFilter
  );

  const inventoryMedicines = (inventoryData?.medicines || [])
    .map((med) => {
      const batches =
        statusFilter === 'ALL'
          ? med.batches
          : med.batches.filter((b) => b.status === statusFilter);
      return { ...med, batches };
    })
    .filter((med) => (statusFilter === 'ALL' ? true : med.batches.length > 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {pharmacy?.name} · Synchronized as of {formatDisplayDate(activeDate)} (Alert window:{' '}
            {inventoryData?.nearExpiryDays ?? 60} days)
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer no-print self-start sm:self-auto"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>

      {/* Report Tabs + Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => handleTabChange('inventory')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
              tab === 'inventory'
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            Inventory Report ({inventoryData?.totalMedicinesCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('expiry')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
              tab === 'expiry'
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            Expiry Report ({(expiryData?.expiredCount ?? 0) + (expiryData?.nearExpiryCount ?? 0)})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-status-filter" className="text-xs font-semibold text-slate-500">
            Status:
          </label>
          <select
            id="report-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            {filterOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'ALL' ? 'All statuses' : opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {tab === 'inventory' && (
        <div className="space-y-4">
          {inventoryMedicines.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No matching medicines or active batches.
            </div>
          ) : (
            inventoryMedicines.map((med) => (
              <div
                key={med.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs break-inside-avoid"
              >
                <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMedicine(med.id)}
                    className="text-left cursor-pointer"
                  >
                    <span className="font-bold text-slate-900 text-sm hover:text-teal-700">
                      {med.name}{' '}
                      <span className="font-semibold text-slate-500">{med.strength}</span>
                    </span>
                    <span className="text-xs text-slate-500 ml-2">({med.form})</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 tabular-nums">
                      Sellable: {med.sellableStock} {med.unit}
                    </span>
                    {med.isLowStock && <StatusBadge status="LOW_STOCK" size="xs" />}
                  </div>
                </div>

                {med.batches.length === 0 ? (
                  <p className="px-5 py-3 text-xs text-slate-400">No active (non-zero) batches.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                          <th className="py-2.5 px-5">Batch</th>
                          <th className="py-2.5 px-4">Quantity</th>
                          <th className="py-2.5 px-4">Expiry</th>
                          <th className="py-2.5 px-4">Remaining</th>
                          <th className="py-2.5 px-5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {med.batches.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2.5 px-5 font-mono-code font-bold text-slate-800">
                              {b.batchNumber}
                            </td>
                            <td className="py-2.5 px-4 font-bold tabular-nums">
                              {b.quantity} {med.unit}
                            </td>
                            <td className="py-2.5 px-4">{formatDisplayDate(b.expiryDate)}</td>
                            <td className="py-2.5 px-4 text-slate-500">
                              {formatDaysLeftLabel(b.daysLeft, b.status)}
                            </td>
                            <td className="py-2.5 px-5">
                              <StatusBadge status={b.status} size="xs" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'expiry' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          {expiryRows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No expired or near-expiry batches matching the selected filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-5">Medicine</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4">Qty</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4">Days Left</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiryRows.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onSelectMedicine(b.medicineId)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-3 px-5 font-bold text-slate-900">
                        {b.medicineName}{' '}
                        <span className="font-medium text-slate-500">{b.strength}</span>
                      </td>
                      <td className="py-3 px-4 font-mono-code font-semibold">{b.batchNumber}</td>
                      <td className="py-3 px-4 font-bold tabular-nums">
                        {b.quantity} {b.unit}
                      </td>
                      <td className="py-3 px-4">{formatDisplayDate(b.expiryDate)}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {formatDaysLeftLabel(b.daysLeft, b.status)}
                      </td>
                      <td className="py-3 px-5">
                        <StatusBadge status={b.status} size="xs" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
