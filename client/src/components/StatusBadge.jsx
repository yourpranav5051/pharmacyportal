const STATUS_STYLES = {
  EXPIRED: {
    label: 'EXPIRED',
    classes: 'bg-red-100 text-red-800 border-red-200',
  },
  'NEAR EXPIRY': {
    label: 'NEAR EXPIRY',
    classes: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  OK: {
    label: 'OK',
    classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  EMPTY: {
    label: 'EMPTY',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.EMPTY;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

export function LowStockBadge({ isLowStock }) {
  if (!isLowStock) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
      LOW STOCK
    </span>
  );
}
