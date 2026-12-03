import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, MinusCircle, XCircle } from 'lucide-react';
import { BATCH_STATUS } from '../utils/stockLogic';

export function StatusBadge({ status, size = 'sm' }) {
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-1 text-xs gap-1.5';

  switch (status) {
    case BATCH_STATUS.EXPIRED:
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-full bg-rose-50 text-rose-700 border border-rose-200 ${sizeClass}`}
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          EXPIRED
        </span>
      );
    case BATCH_STATUS.NEAR_EXPIRY:
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200 ${sizeClass}`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          NEAR EXPIRY
        </span>
      );
    case BATCH_STATUS.OK:
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClass}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          OK
        </span>
      );
    case BATCH_STATUS.EMPTY:
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-full bg-slate-100 text-slate-600 border border-slate-200 ${sizeClass}`}
        >
          <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          EMPTY
        </span>
      );
    case 'LOW_STOCK':
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-full bg-orange-50 text-orange-700 border border-orange-200 ${sizeClass}`}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          LOW STOCK
        </span>
      );
    default:
      return null;
  }
}

export function FefoBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold tracking-wide uppercase">
      FEFO · Sell First
    </span>
  );
}
