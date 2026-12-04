import { useEffect, useState } from 'react';
import { BellRing, Save, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

const PRESET_DAYS = [30, 60, 90];

export default function SettingsPage() {
  const { user, pharmacy, actions, showToast } = useApp();
  const [pharmacyName, setPharmacyName] = useState(pharmacy?.name || '');
  const [nearExpiryDays, setNearExpiryDays] = useState(String(pharmacy?.nearExpiryDays ?? 60));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getSettings()
      .then((res) => {
        if (!active) return;
        setPharmacyName(res.pharmacyName || '');
        setNearExpiryDays(String(res.nearExpiryDays));
      })
      .catch(() => {
        // Fallback to cached session values if settings fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (saving) return;

    const days = Number(nearExpiryDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      showToast('Warning days must be a whole number between 1 and 365.', 'error');
      return;
    }

    setSaving(true);
    try {
      await actions.saveSettings({ nearExpiryDays: days });
    } catch (err) {
      showToast(err.message || 'Unable to update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Pharmacy Settings
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure near-expiry warning window and review your tenant workspace
        </p>
      </div>

      {/* Main Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5"
      >
        <div>
          <label
            htmlFor="settings-pharmacy-name"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Pharmacy Name
          </label>
          <input
            id="settings-pharmacy-name"
            type="text"
            value={pharmacyName}
            disabled
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600"
          />
        </div>

        <div>
          <label
            htmlFor="settings-near-expiry"
            className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            Near-Expiry Warning Period (Days)
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {PRESET_DAYS.map((preset) => (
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
            id="settings-near-expiry"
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
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Account & Data Isolation Info */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
          <ShieldCheck className="w-4.5 h-4.5 text-teal-600" />
          Account &amp; Pharmacy Isolation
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
            <span className="font-mono-code font-bold text-slate-900">{pharmacy?.id}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
