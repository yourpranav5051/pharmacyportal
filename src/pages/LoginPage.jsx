import React, { useState } from 'react';
import { ArrowRight, Building2, Lock, Mail, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';

const DEMO_ACCOUNTS = [
  {
    label: 'CarePlus Pharmacy',
    sub: 'Pharmacist · Full Access',
    email: 'careplus@medstock.demo',
    pass: 'demo123',
    badge: 'Pharmacy 1',
  },
  {
    label: 'CarePlus Assistant',
    sub: 'Staff · Counter & Stock',
    email: 'assistant@medstock.demo',
    pass: 'demo123',
    badge: 'Pharmacy 1',
  },
  {
    label: 'GreenCross Medicals',
    sub: 'Pharmacist · Isolated Data',
    email: 'greencross@medstock.demo',
    pass: 'demo123',
    badge: 'Pharmacy 2',
  },
];

export default function LoginPage() {
  const { login, registerPharmacy } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('careplus@medstock.demo');
  const [password, setPassword] = useState('demo123');
  const [pharmacyName, setPharmacyName] = useState('');
  const [userName, setUserName] = useState('');
  const [nearExpiryDays, setNearExpiryDays] = useState('60');
  const [error, setError] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    try {
      login(email, password);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRegister = (e) => {
    e.preventDefault();
    setError('');
    try {
      registerPharmacy({ pharmacyName, userName, email, password, nearExpiryDays });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleQuickDemo = (demo) => {
    setError('');
    try {
      login(demo.email, demo.pass);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F3A] flex flex-col lg:flex-row">
      {/* Brand & Visual Showcase Panel (Desktop left, compact top on Mobile) */}
      <div className="lg:w-1/2 xl:w-[54%] p-6 sm:p-10 lg:p-14 flex flex-col justify-between text-white relative overflow-hidden">
        {/* Decorative background glows */}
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
            catch near-expiry packs early with <span className="text-teal-300 font-semibold">FEFO</span>, and build reorder lists in seconds.
          </p>

          {/* Illustrative Hero Preview Card (Desktop & Tablet) */}
          <div className="hidden sm:block mt-8 max-w-md rounded-2xl bg-white/6 border border-teal-400/30 p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-sm">Paracetamol 500 mg</span>
              <span className="text-[10px] font-bold tracking-wider uppercase text-amber-300">
                Live Batch Logic
              </span>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-slate-200">Batch A</span>
                <span className="text-slate-300">40 strips</span>
                <span className="text-slate-300">34 days left</span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px]">
                  NEAR EXPIRY
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-slate-200">Batch B</span>
                <span className="text-slate-300">60 strips</span>
                <span className="text-slate-300">155 days left</span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-bold text-[10px]">
                  OK
                </span>
              </div>
            </div>
            <p className="mt-3 pt-2.5 border-t border-white/10 text-[11px] text-teal-300">
              Expired batches are automatically excluded from sellable stock.
            </p>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-6 text-xs text-slate-400 relative z-10 pt-8">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            Pharmacy-isolated data
          </span>
          <span>Mobile & Desktop Ready</span>
          <span>Zero-negative stock rules</span>
        </div>
      </div>

      {/* Auth Form Panel */}
      <div className="flex-1 bg-[#F4F7FA] rounded-t-3xl lg:rounded-none lg:rounded-l-3xl p-6 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {mode === 'login' ? 'Sign in to Pharmacy' : 'Register Pharmacy'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {mode === 'login'
                    ? 'Access only your pharmacy’s medicines and batches'
                    : 'Create an isolated workspace for your store'}
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Existing Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  setError('');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New Pharmacy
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pharmacist@pharmacy.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Open Pharmacy Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pharmacy Name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="e.g., Sunrise Pharmacy"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pharmacist Name
                    </label>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Warning Days
                    </label>
                    <select
                      value={nearExpiryDays}
                      onChange={(e) => setNearExpiryDays(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    >
                      <option value="30">30 days</option>
                      <option value="60">60 days</option>
                      <option value="90">90 days</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@pharmacy.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 4 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#133258] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Create Pharmacy Workspace
                </button>
              </form>
            )}
          </div>

          {/* 1-Click Demo Switcher */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-bold text-slate-700 mb-2.5">
              Quick Demo Logins (Test Multi-Pharmacy Isolation)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  onClick={() => handleQuickDemo(demo)}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 text-left transition-all cursor-pointer"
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

          <p className="text-center text-[11px] text-slate-500">
            MedStock is a student MVP prototype, not certified pharmacy or medical software.
          </p>
        </div>
      </div>
    </div>
  );
}
