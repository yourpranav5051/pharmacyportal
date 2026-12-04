import { useState } from 'react';
import { ArrowRight, Building2, Lock, Mail, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Demo Pharmacy A',
    sub: 'Alice Pharmacist · 60d alert window',
    email: 'pharmacist.a@medstock.local',
    pass: 'demo1234',
    badge: 'Pharmacy 1',
  },
  {
    label: 'Demo Pharmacy B',
    sub: 'Bob Pharmacist · Isolated Tenant',
    email: 'pharmacist.b@medstock.local',
    pass: 'demo1234',
    badge: 'Pharmacy 2',
  },
];

export default function LoginPage() {
  const { isAuthenticated, login, registerPharmacy } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('pharmacist.a@medstock.local');
  const [password, setPassword] = useState('demo1234');
  const [pharmacyName, setPharmacyName] = useState('');
  const [userName, setUserName] = useState('');
  const [nearExpiryDays, setNearExpiryDays] = useState('60');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await registerPharmacy({ pharmacyName, userName, email, password, nearExpiryDays });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const firstFieldErr = err.fieldErrors ? Object.values(err.fieldErrors)[0] : '';
      setError(firstFieldErr || err.message || 'Unable to register pharmacy');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (demo) => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(demo.email, demo.pass);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F3A] flex flex-col lg:flex-row">
      {/* Brand & Visual Showcase Panel */}
      <div className="lg:w-1/2 xl:w-[54%] p-6 sm:p-10 lg:p-14 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-amber-300 mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Batch-Aware Pharmacy Inventory
          </div>

          <div className="flex items-center gap-3.5 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
              <div className="w-7 h-4 rounded-full border-2 border-amber-300 overflow-hidden flex -rotate-35">
                <div className="w-1/2 bg-teal-400" />
                <div className="w-1/2 bg-white" />
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">MedStock</h1>
          </div>

          <p className="text-slate-300 text-sm sm:text-base max-w-lg leading-relaxed">
            One medicine, many batches, different expiry dates. Track exact sellable stock,
            catch near-expiry packs early with{' '}
            <span className="text-teal-300 font-semibold">FEFO</span>, and isolate every pharmacy
            tenant cleanly.
          </p>

          {/* Hero Preview Card */}
          <div className="hidden sm:block mt-8 max-w-md rounded-2xl bg-white/6 border border-teal-400/30 p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-sm">Paracetamol 500mg</span>
              <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-[11px] font-bold">
                100 Sellable
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/30">
                <span className="font-mono-code font-semibold">PARA-A-EXP</span>
                <span className="text-rose-300 font-bold">EXPIRED · Excluded</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/30">
                <span className="font-mono-code font-semibold">PARA-A-NEAR</span>
                <span className="text-amber-300 font-bold">FEFO · 25 days left</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/30">
                <span className="font-mono-code font-semibold">PARA-A-OK</span>
                <span className="text-emerald-300 font-bold">OK · 150 days left</span>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 relative z-10">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          Multi-tenant JWT isolation · Atomic MongoDB stock protection
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 bg-[#F4F7FA] lg:rounded-l-3xl p-5 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200/80 p-6 sm:p-8">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create Pharmacy
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Open Pharmacy Workspace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label htmlFor="reg-pharmacy" className="block text-xs font-semibold text-slate-700 mb-1">
                    Pharmacy Name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-pharmacy"
                      type="text"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="e.g., Sunrise Pharmacy"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="e.g., Priya Sharma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-warn" className="block text-xs font-semibold text-slate-700 mb-1">
                      Warning Days
                    </label>
                    <input
                      id="reg-warn"
                      type="number"
                      min="1"
                      max="365"
                      value={nearExpiryDays}
                      onChange={(e) => setNearExpiryDays(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#133258] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Creating...' : 'Create Pharmacy Account'}
                </button>
              </form>
            )}
          </div>

          {/* Quick Demo Accounts */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Quick Demo Sign-In (Seeded Accounts)
            </p>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo(demo)}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 text-left transition-all cursor-pointer disabled:opacity-50"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{demo.label}</p>
                    <p className="text-[11px] text-slate-500">{demo.sub}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-600">
                    {demo.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
