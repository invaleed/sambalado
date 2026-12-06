import React from 'react';

export function StatusBadge({ status }) {
  const styles = {
    'Blind': 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    'Partial (<O-0)': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    'O-0': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    'O-1': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    'O-2': 'bg-lime-500/15 text-lime-300 border-lime-500/30',
    'O-3': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>
      {status}
    </span>
  );
}

export function ComplianceBadge({ value }) {
  const isOk = value === 'Compliant';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
      isOk
        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
        : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
    }`}>
      {value}
    </span>
  );
}

export function AgingBadge({ aging }) {
  const styles = {
    'Overdue': 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    'Due Soon': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    'On Track': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    'Completed': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[aging] || 'bg-slate-800 text-slate-300'}`}>
      {aging}
    </span>
  );
}
