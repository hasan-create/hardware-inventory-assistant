import React from 'react';

export default function StatCard({ label, value, helper, tone = 'default' }) {
  let valueClass = 'text-slate-900';
  if (tone === 'warn') valueClass = 'text-amber-700';
  if (tone === 'danger') valueClass = 'text-red-700';
  if (tone === 'accent') valueClass = 'text-blue-800';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${valueClass}`}>
        {value}
      </div>
      {helper && <div className="mt-1.5 text-xs text-slate-500">{helper}</div>}
    </div>
  );
}
