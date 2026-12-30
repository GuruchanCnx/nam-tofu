import { useEffect, useState } from 'react';
import { BadgeCheck, Timer } from 'lucide-react';

export const TRACK_STAGES = ['pending', 'preparing', 'ready', 'completed'] as const;
export const TRACK_LABEL: Record<string, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Picked up',
  cancelled: 'Cancelled',
};

function fmt(ms: number): string {
  if (ms <= 0) return '0:00';
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function OrderStatusTracker({ order, avgMin = 12 }: { order: { status: string; created_at: string; order_code: string }; avgMin?: number }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (order.status === 'completed' || order.status === 'cancelled') return;
    const t = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [order.status]);
  const cancelled = order.status === 'cancelled';
  const idx = (TRACK_STAGES as readonly string[]).indexOf(order.status);
  const safeIdx = idx < 0 ? 0 : idx;
  const stagePct = cancelled ? 0 : Math.min(100, ((safeIdx + 1) / TRACK_STAGES.length) * 100);
  const total = avgMin * 60000;
  const target = new Date(order.created_at).getTime() + total;
  const done = order.status === 'ready' || order.status === 'completed';
  const remain = done ? 0 : Math.max(0, target - Date.now());
  const timePct = cancelled ? 0 : order.status === 'completed' ? 100 : Math.min(100, Math.round(((total - remain) / total) * 100));
  return (
    <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900" aria-label="Order status tracker">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-lg font-bold">{order.order_code}</p>
        {!cancelled && !done && (
          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-cocoa-700/10 px-4 font-bold tabular-nums" aria-live="polite">
            <Timer size={18} /> Ready in ~{fmt(remain)}
          </span>
        )}
        {done && order.status === 'ready' && (
          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-green-600 px-4 font-bold text-white">
            <BadgeCheck size={18} /> Ready now
          </span>
        )}
        {cancelled && <span className="rounded-full bg-red-500/15 px-4 py-2 font-bold text-red-700 dark:text-red-300">Cancelled</span>}
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-cocoa-700/15" role="progressbar" aria-valuenow={Math.round(stagePct)} aria-valuemin={0} aria-valuemax={100} aria-label="Order progress">
        <div className="h-full rounded-full bg-cocoa-700 transition-all duration-700 ease-out" style={{ width: `${stagePct}%` }} />
      </div>
      <div className="mt-3 flex">
        {TRACK_STAGES.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition-colors duration-500 ${!cancelled && i <= safeIdx ? 'bg-cocoa-700 text-cream-50' : 'bg-cocoa-700/15 opacity-60'}`} title={TRACK_LABEL[s]}>
              {!cancelled && i <= safeIdx ? <BadgeCheck size={18} /> : i + 1}
            </span>
            {i < TRACK_STAGES.length - 1 && <span className="mx-1 h-1.5 flex-1 rounded-full bg-cocoa-700/15" />}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex">
        {TRACK_STAGES.map((s) => (
          <span key={s} className="flex-1 text-center text-xs font-bold opacity-80 last:flex-none">{TRACK_LABEL[s]}</span>
        ))}
      </div>
      {!cancelled && order.status !== 'completed' && (
        <div className="mt-4">
          <div className="h-2.5 overflow-hidden rounded-full bg-cocoa-700/10" role="progressbar" aria-valuenow={timePct} aria-valuemin={0} aria-valuemax={100} aria-label="Estimated wait">
            <div className={`h-full rounded-full transition-all duration-1000 ease-linear ${done ? 'bg-green-600' : 'bg-amber-500'}`} style={{ width: `${done ? 100 : timePct}%` }} />
          </div>
          <p className="mt-1.5 text-center text-sm opacity-70">{done ? 'Your bowl is waiting at the counter.' : `About ${fmt(remain)} left · estimate from ~${avgMin} min average · kitchen 7:00 AM - 2:00 PM`}</p>
        </div>
      )}
    </div>
  );
}
