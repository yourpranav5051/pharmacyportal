import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { api } from '../api/client';
import { LowStockBadge, StatusBadge } from '../components/StatusBadge';

export default function ReportsPage() {
  const [tab, setTab] = useState('inventory'); // 'inventory' | 'expiry'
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
  }, []);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setStatusFilter('ALL');
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading reports...</p>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const filterOptions =
    tab === 'inventory'
      ? ['ALL', 'EXPIRED', 'NEAR EXPIRY', 'OK']
      : ['ALL', 'EXPIRED', 'NEAR EXPIRY'];

  const filteredExpiryBatches = (expiryData?.batches || []).filter((b) =>
    statusFilter === 'ALL' ? true : b.status === statusFilter
  );

  const filteredInventoryMedicines = (inventoryData?.medicines || [])
    .map((med) => {
      const batches =
        statusFilter === 'ALL'
          ? med.batches
          : med.batches.filter((b) => b.status === statusFilter);
      return { ...med, batches };
    })
    .filter((med) => (statusFilter === 'ALL' ? true : med.batches.length > 0));

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500">
            Active inventory and expiry summary (alert window: {inventoryData?.nearExpiryDays} days)
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 print:hidden"
        >
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </button>
      </div>

      {/* Tabs + Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 print:hidden">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleTabChange('inventory')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'inventory'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            Inventory Report
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('expiry')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'expiry'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            Expiry Report
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-status-filter" className="text-xs font-medium text-slate-500">
            Status:
          </label>
          <select
            id="report-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          >
            {filterOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'ALL' ? 'All statuses' : opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {tab === 'inventory' ? (
        <div className="space-y-4">
          {filteredInventoryMedicines.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No matching medicines or active batches.
            </div>
          ) : (
            filteredInventoryMedicines.map((med) => (
              <div
                key={med.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm break-inside-avoid"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-5 py-3 border-b border-slate-200">
                  <div>
                    <span className="font-semibold text-slate-900">{med.name}</span>{' '}
                    <span className="text-sm text-slate-500">
                      {med.strength} · {med.form}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span>
                      Sellable:{' '}
                      <strong>
                        {med.sellableStock} {med.unit}
                      </strong>
                    </span>
                    <LowStockBadge isLowStock={med.isLowStock} />
                  </div>
                </div>

                {med.batches.length === 0 ? (
                  <p className="px-5 py-3 text-xs text-slate-500">No active (non-zero) batches.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-5 py-2">Batch #</th>
                        <th className="px-5 py-2">Quantity</th>
                        <th className="px-5 py-2">Expiry Date</th>
                        <th className="px-5 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {med.batches.map((b) => (
                        <tr key={b.id}>
                          <td className="px-5 py-2.5 font-medium">{b.batchNumber}</td>
                          <td className="px-5 py-2.5">
                            {b.quantity} {med.unit}
                          </td>
                          <td className="px-5 py-2.5">{b.expiryDate}</td>
                          <td className="px-5 py-2.5">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          {filteredExpiryBatches.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No expired or near-expiry batches matching the selected filter.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Batch #</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3">Expiry Date</th>
                  <th className="px-5 py-3">Days Left</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpiryBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{b.medicineName}</div>
                      <div className="text-xs text-slate-500">
                        {b.strength} · {b.form}
                      </div>
                    </td>
                    <td className="px-5 py-3 font-medium">{b.batchNumber}</td>
                    <td className="px-5 py-3">
                      {b.quantity} {b.unit}
                    </td>
                    <td className="px-5 py-3">{b.expiryDate}</td>
                    <td className="px-5 py-3 text-slate-600">{b.daysLeft}d</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
