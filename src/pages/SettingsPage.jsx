import React, { useEffect, useState } from 'react';
import { CalendarClock, RotateCcw, Save, ShieldCheck, Sliders } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTodayDateString } from '../utils/stockLogic';

const WARNING_PRESETS = [30, 60, 90];

export default function SettingsPage() {
  const { pharmacy, user, actions, simulatedDate, setSimulatedDate } = useApp();
  const [name, setName] = useState(pharmacy?.name || '');
  const [nearExpiryDays, setNearExpiryDays] = useState(String(pharmacy?.nearExpiryDays ?? 60));
  const [error, setError] = useState('');
  const [dateInput, setDateInput] = useState(simulatedDate || getTodayDateString());

  useEffect(() => {
    setName(pharmacy?.name || '');
    setNearExpiryDays(String(pharmacy?.nearExpiryDays ?? 60));
  }, [pharmacy]);

  const handleSave = (e) => {
    e.preventDefault();
    setError('');
    try {
      actions.saveSettings({ name, nearExpiryDays });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Pharmacy Settings
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure expiry warning windows and manage your pharmacy workspace
        </p>
      </div>

      {/* Main Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Expiry Alert Threshold</h2>
            <p className="text-xs text-slate-500">
              Changes immediately recalculate near-expiry badges on Dashboard & Reports
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Pharmacy Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Expiry Warning Period (days before expiry)
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {WARNING_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNearExpiryDays(String(preset))}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  Number(nearExpiryDays) === preset
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {preset} days
              </button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            max="365"
            step="1"
            value={nearExpiryDays}
            onChange={(e) => setNearExpiryDays(e.target.value)}
            className="w-full sm:w-48 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
          <p className="text-xs text-slate-500 mt-1.5">
            Any batch with stock &gt; 0 expiring within{' '}
            <strong className="text-slate-800">{nearExpiryDays || 0} days</strong> is flagged as{' '}
            <span className="font-semibold text-amber-700">NEAR EXPIRY</span>.
          </p>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>

      {/* Account & Data Isolation Info */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <ShieldCheck className="w-4.5 h-4.5 text-teal-600" />
          Account & Pharmacy Isolation
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 block">Signed-in User</span>
            <span className="font-bold text-slate-900">
              {user?.name} ({user?.role})
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 block">Pharmacy ID Scope</span>
            <span className="font-mono-code font-bold text-slate-900">{pharmacy?._id}</span>
          </div>
        </div>
      </div>

      {/* QA / Presentation Date Simulator & Demo Reset */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <CalendarClock className="w-4.5 h-4.5 text-amber-600" />
          Demo & Testing Tools (Section 10 Verification)
        </div>
        <p className="text-xs text-slate-500">
          Preview how batch statuses & sellable totals recalculate on a future date, or reset all
          sample pharmacy data back to defaults.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold tabular-nums"
          />
          <button
            type="button"
            onClick={() => setSimulatedDate(dateInput)}
            className="px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer"
          >
            Preview on Date
          </button>
          {simulatedDate && (
            <button
              type="button"
              onClick={() => {
                setSimulatedDate(null);
                setDateInput(getTodayDateString());
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer"
            >
              Reset to Today
            </button>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            Restore original CarePlus & GreenCross sample data
          </span>
          <button
            type="button"
            onClick={actions.resetAllDemoData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
