import React from 'react';
import {
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Pill,
  Settings,
  ShieldCheck,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'medicines', label: 'Medicines', mobileLabel: 'Stock', icon: Pill },
  { id: 'reports', label: 'Reports', mobileLabel: 'Reports', icon: FileBarChart2 },
  { id: 'reorder', label: 'Reorder List', mobileLabel: 'Reorder', icon: ShoppingCart },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export default function Layout({ activeTab, onNavigate, children }) {
  const { user, pharmacy, metrics, reorderItems, toasts, dismissToast, logout, simulatedDate } =
    useApp();

  const alertCount =
    (metrics?.counts?.expiredBatches || 0) + (metrics?.counts?.nearExpiryBatches || 0);
  const pendingReorderCount = reorderItems.filter((r) => !r.ordered).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4F7FA] text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B1F3A] text-white border-r border-slate-800 no-print">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center">
              <div className="w-6 h-3.5 rounded-full border border-amber-300 overflow-hidden flex -rotate-35">
                <div className="w-1/2 bg-teal-400" />
                <div className="w-1/2 bg-white" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight leading-none">MedStock</h1>
              <p className="text-[11px] text-teal-300 font-medium mt-1">
                Batch & Expiry Manager
              </p>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-white/8 border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white truncate">{pharmacy?.name}</span>
              <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Warning window: <span className="text-amber-300 font-semibold">{pharmacy?.nearExpiryDays} days</span>
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge =
              item.id === 'dashboard' && alertCount > 0
                ? alertCount
                : item.id === 'reorder' && pendingReorderCount > 0
                ? pendingReorderCount
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/8'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4.5 h-4.5" />
                  {item.label}
                </span>
                {badge !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-amber-400/20 text-amber-300'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {simulatedDate && (
            <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200">
              Preview Date Active: <span className="font-bold">{simulatedDate}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.role}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Student MVP prototype · Not certified medical software
          </p>
        </div>
      </aside>

      {/* Mobile & Tablet Sticky Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#0B1F3A] text-white px-4 py-3 shadow-md no-print">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
              <div className="w-4.5 h-2.5 rounded-full border border-amber-300 overflow-hidden flex -rotate-35">
                <div className="w-1/2 bg-teal-400" />
                <div className="w-1/2 bg-white" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight">MedStock</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-teal-200 font-semibold">
                  {pharmacy?.nearExpiryDays}d warn
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">{pharmacy?.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs text-slate-300">{user?.name}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-68 pb-24 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)] no-print">
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge =
              item.id === 'dashboard' && alertCount > 0
                ? alertCount
                : item.id === 'reorder' && pendingReorderCount > 0
                ? pendingReorderCount
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-8 h-1 rounded-b-full bg-teal-600" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {badge !== null && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notifications */}
      <div className="fixed top-16 lg:top-5 right-4 left-4 sm:left-auto sm:w-88 z-50 space-y-2 pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold transition-all ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : toast.type === 'info'
                ? 'bg-[#0B1F3A] text-white border-slate-700'
                : 'bg-emerald-600 text-white border-emerald-700'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="opacity-80 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
