import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Clock, PackageMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { LowStockBadge, StatusBadge } from '../components/StatusBadge';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('expired');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading dashboard...</p>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const counts = data.counts;
  const expired = data.expiredBatches || [];
  const nearExpiry = data.nearExpiryBatches || [];
  const lowStock = data.lowStockMedicines || [];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Tracking {counts.totalMedicinesCount} medicines · near-expiry alert window:{' '}
            <strong className="text-slate-700">{data.nearExpiryDays} days</strong>
          </p>
        </div>
        <Link
          to="/medicines"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Manage Medicines
        </Link>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('expired')}
          className={`text-left rounded-xl border p-5 transition-shadow hover:shadow-md ${
            activeTab === 'expired'
              ? 'border-red-400 bg-red-50/70 ring-2 ring-red-200'
              : 'border-red-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-red-800">Expired Batches</span>
            <AlertCircle className="h-5 w-5 text-red-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-red-700">{counts.expiredBatchesCount}</div>
          <p className="mt-1 text-xs text-red-600">Remove from sellable inventory</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('nearExpiry')}
          className={`text-left rounded-xl border p-5 transition-shadow hover:shadow-md ${
            activeTab === 'nearExpiry'
              ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-200'
              : 'border-amber-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-amber-900">Near-Expiry Batches</span>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-700">
            {counts.nearExpiryBatchesCount}
          </div>
          <p className="mt-1 text-xs text-amber-700">
            Within {data.nearExpiryDays} days
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lowStock')}
          className={`text-left rounded-xl border p-5 transition-shadow hover:shadow-md ${
            activeTab === 'lowStock'
              ? 'border-orange-400 bg-orange-50/70 ring-2 ring-orange-200'
              : 'border-orange-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-orange-900">Low-Stock Medicines</span>
            <PackageMinus className="h-5 w-5 text-orange-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-orange-700">
            {counts.lowStockMedicinesCount}
          </div>
          <p className="mt-1 text-xs text-orange-700">At or below reorder threshold</p>
        </button>
      </div>

      {/* Tabbed Actionable Lists */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex gap-1 border-b border-slate-200 px-4 pt-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('expired')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'expired'
                ? 'border-red-600 text-red-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Expired Batches ({expired.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nearExpiry')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'nearExpiry'
                ? 'border-amber-600 text-amber-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Near-Expiry Batches ({nearExpiry.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lowStock')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'lowStock'
                ? 'border-orange-600 text-orange-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Low-Stock Medicines ({lowStock.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'expired' && (
            <BatchAlertTable
              batches={expired}
              emptyText="No expired batches with remaining stock."
            />
          )}
          {activeTab === 'nearExpiry' && (
            <BatchAlertTable
              batches={nearExpiry}
              emptyText={`No batches expiring within the next ${data.nearExpiryDays} days.`}
            />
          )}
          {activeTab === 'lowStock' && (
            <LowStockTable medicines={lowStock} />
          )}
        </div>
      </div>
    </section>
  );
}

function BatchAlertTable({ batches, emptyText }) {
  if (batches.length === 0) {
    return <p className="p-8 text-center text-sm text-slate-500">{emptyText}</p>;
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
        <tr>
          <th className="px-5 py-3">Medicine</th>
          <th className="px-5 py-3">Batch #</th>
          <th className="px-5 py-3">Quantity</th>
          <th className="px-5 py-3">Expiry Date</th>
          <th className="px-5 py-3">Status</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {batches.map((b) => (
          <tr key={b.id} className="hover:bg-slate-50">
            <td className="px-5 py-3">
              <Link
                to={`/medicines?medicineId=${b.medicineId}`}
                className="font-semibold text-blue-700 hover:underline"
              >
                {b.medicineName}
              </Link>
              <div className="text-xs text-slate-500">
                {b.strength} · {b.form}
              </div>
            </td>
            <td className="px-5 py-3 font-medium text-slate-800">{b.batchNumber}</td>
            <td className="px-5 py-3">
              {b.quantity} {b.unit}
            </td>
            <td className="px-5 py-3">
              <div>{b.expiryDate}</div>
              <div className="text-xs text-slate-500">
                {b.daysLeft < 0
                  ? `${Math.abs(b.daysLeft)}d ago`
                  : b.daysLeft === 0
                  ? 'Today'
                  : `${b.daysLeft}d left`}
              </div>
            </td>
            <td className="px-5 py-3">
              <StatusBadge status={b.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LowStockTable({ medicines }) {
  if (medicines.length === 0) {
    return (
      <p className="p-8 text-center text-sm text-slate-500">
        All medicines are above their low-stock thresholds.
      </p>
    );
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs font-medium uppercase text-slate-500">
        <tr>
          <th className="px-5 py-3">Medicine</th>
          <th className="px-5 py-3">Sellable Stock</th>
          <th className="px-5 py-3">Threshold</th>
          <th className="px-5 py-3">Earliest Expiry</th>
          <th className="px-5 py-3">Alert</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {medicines.map((med) => (
          <tr key={med.id} className="hover:bg-slate-50">
            <td className="px-5 py-3">
              <Link
                to={`/medicines?medicineId=${med.id}`}
                className="font-semibold text-blue-700 hover:underline"
              >
                {med.name}
              </Link>
              <div className="text-xs text-slate-500">
                {med.strength} · {med.form}
              </div>
            </td>
            <td className="px-5 py-3 font-semibold text-slate-900">
              {med.sellableStock} {med.unit}
            </td>
            <td className="px-5 py-3 text-slate-600">{med.lowStockThreshold}</td>
            <td className="px-5 py-3 text-slate-600">{med.earliestExpiryDate || '—'}</td>
            <td className="px-5 py-3">
              <LowStockBadge isLowStock={med.isLowStock} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
