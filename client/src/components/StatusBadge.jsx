const BADGE_STYLES = {
  available: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  active: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  completed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  accepted: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  delivered: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  new: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  contacted: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  qualified: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  sold: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  leased: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  expired: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  terminated: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  cancelled: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  rejected: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  closed: 'bg-slate-500/20 text-slate-300 border-slate-500/30'
};

export default function StatusBadge({ value }) {
  const key = String(value || '').toLowerCase();
  const styles = BADGE_STYLES[key] || 'bg-slate-700/60 text-slate-200 border-slate-600/50';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {value}
    </span>
  );
}
