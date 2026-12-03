import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';

const PRESETS = [30, 60, 90];

export default function SettingsPage() {
  const { updatePharmacy } = useAuth();
  const [nearExpiryDays, setNearExpiryDays] = useState('60');
  const [pharmacyName, setPharmacyName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getSettings()
      .then((res) => {
        if (!active) return;
        setPharmacyName(res.pharmacyName || '');
        setNearExpiryDays(String(res.nearExpiryDays));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load settings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsed = Number(nearExpiryDays);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
      setError('Warning window must be a whole number between 1 and 365 days.');
      return;
    }

    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      const updated = await api.updateSettings(parsed);
      setNearExpiryDays(String(updated.nearExpiryDays));
      updatePharmacy({ nearExpiryDays: updated.nearExpiryDays, name: updated.pharmacyName });
      setSavedNotice(`Near-expiry warning period updated to ${updated.nearExpiryDays} days.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.fieldErrors?.nearExpiryDays || err.message);
      } else {
        setError('Unable to update settings');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading settings...</p>;
  }

  return (
    <section className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Configure expiry alert rules for <strong>{pharmacyName || 'your pharmacy'}</strong>.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
        <div>
          <label htmlFor="near-expiry-days" className="block text-sm font-medium text-slate-700">
            Near-expiry warning period (days)
          </label>
          <p className="mt-1 text-xs text-slate-500">
            Batches expiring within this many days are flagged as NEAR EXPIRY on the Dashboard and
            Expiry Report.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setNearExpiryDays(String(days));
                  setSavedNotice('');
                }}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                  Number(nearExpiryDays) === days
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {days} days
              </button>
            ))}
          </div>

          <input
            id="near-expiry-days"
            type="number"
            min="1"
            max="365"
            step="1"
            value={nearExpiryDays}
            onChange={(e) => {
              setNearExpiryDays(e.target.value);
              setSavedNotice('');
            }}
            className="mt-3 w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            required
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {savedNotice}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </section>
  );
}
