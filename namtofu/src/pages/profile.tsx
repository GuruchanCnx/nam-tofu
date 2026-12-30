import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Clock, Gift, Heart, RotateCcw, ShoppingBag, Star } from 'lucide-react';
import { api, fetchCached, getFavIds, getMyOrders, imgSrc, num, thb, TTL_MENU, PLACEHOLDER_IMG, type MenuItem, type Order } from '../lib/store';
import { useToast } from '../components/toast';

const STATUS_FILTERS = ['all', 'pending', 'preparing', 'ready', 'completed', 'cancelled'] as const;
const DATE_FILTERS = [
  { key: 'all', label: 'All time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Last 7 days' },
] as const;

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function ProfilePage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusF, setStatusF] = useState<string>('all');
  const [dateF, setDateF] = useState<string>('all');
  const [fb, setFb] = useState<Record<number, { stars: number; comment: string; sent: boolean; busy: boolean }>>({});
  const [favs] = useState<number[]>(() => getFavIds());
  const nav = useNavigate();
  const { push } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const codes = getMyOrders();
        const [found, cached] = await Promise.all([
          Promise.all(codes.slice(0, 12).map((c) => api.ordersList(`?code=${encodeURIComponent(c)}`).then((r) => r[0] || null).catch(() => null))),
          fetchCached('ntw_home', TTL_MENU, async () => {
            const [m, t, s] = await Promise.all([api.menuList(), api.toppingsList(), api.settingsGet()]);
            return { m, t, s };
          }).catch(() => ({ m: [] as MenuItem[] })),
        ]);
        setOrders(found.filter((o): o is Order => !!o));
        setMenu((cached as { m: MenuItem[] }).m || []);
      } catch { /* keep empty */ } finally { setLoading(false); }
    })();
  }, []);

  const filtered = useMemo(() => {
    const now = new Date();
    return orders
      .filter((o) => (statusF === 'all' ? true : o.status === statusF))
      .filter((o) => {
        if (dateF === 'all') return true;
        const d = new Date(o.created_at);
        if (dateF === 'today') return sameDay(d, now);
        return now.getTime() - d.getTime() < 7 * 86400000;
      });
  }, [orders, statusF, dateF]);

  const total = useMemo(() => orders.reduce((s, o) => s + num(o.total), 0), [orders]);
  const points = Math.floor(total / 10);
  const chartData = useMemo(
    () =>
      [...orders]
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
        .slice(-10)
        .map((o) => ({
          date: new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          spend: Math.round(num(o.total)),
        })),
    [orders]
  );
  const favItems = menu.filter((m) => favs.includes(m.id));

  const reorder = (o: Order) => {
    const first = o.items?.[0];
    if (first?.menu_item_id) nav(`/order?item=${first.menu_item_id}`);
    else nav('/order');
  };

  const sendFeedback = async (o: Order) => {
    const f = fb[o.id] || { stars: 5, comment: '', sent: false, busy: false };
    setFb((p) => ({ ...p, [o.id]: { ...f, busy: true } }));
    try {
      const line = `[Feedback ${f.stars || 5}★] ${(f.comment || 'Thank you!').trim()}`;
      const notes = `${o.notes || ''}\n${line}`.trim();
      await api.orderUpdate({ id: o.id, notes });
      setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, notes } : x)));
      setFb((p) => ({ ...p, [o.id]: { ...f, busy: false, sent: true } }));
      push('Thanks for the feedback!', `${o.order_code} rated ${f.stars || 5} stars.`);
    } catch (e) {
      setFb((p) => ({ ...p, [o.id]: { ...f, busy: false } }));
      push('Could not save feedback', e instanceof Error ? e.message : 'Try again');
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 pb-40">
      <h1 className="font-display text-4xl font-semibold">My profile</h1>
      <p className="mt-1 text-lg opacity-75">Points, spending, history and favorites — on this device.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-3xl bg-cocoa-700 p-6 text-cream-50">
          <p className="flex items-center gap-2 opacity-80"><Gift size={18} /> Loyalty points</p>
          <p className="mt-1 font-display text-5xl font-bold">{loading ? '…' : points}</p>
          <p className="mt-1 opacity-80">1 point per ฿10 · {thb(total)} spent in {orders.length} order{orders.length === 1 ? '' : 's'}</p>
        </div>
        <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-6 dark:bg-night-900">
          <p className="flex items-center gap-2 font-bold"><Heart size={18} /> Favorites</p>
          <p className="mt-1 font-display text-4xl font-bold">{favItems.length}</p>
          <p className="mt-1 opacity-70">Tap the heart on any dish to save it here.</p>
        </div>
      </div>

      <div className="mt-4 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Clock size={20} /> Spending over time</h2>
        {loading ? (
          <div className="skeleton mt-3 h-56 rounded-2xl" />
        ) : chartData.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-cocoa-700/[0.06] p-5 text-center opacity-75">No orders yet — your chart will grow here.</p>
        ) : (
          <div className="mt-2 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`฿${v}`, 'Spent']} />
                <Area type="monotone" dataKey="spend" stroke="#6F4527" strokeWidth={3} fill="#6F4527" fillOpacity={0.18} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="mt-6">
        <h2 className="font-display text-3xl font-semibold">Order history</h2>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((s) => (
            <button key={s} onClick={() => setStatusF(s)} className={`min-h-[48px] shrink-0 rounded-full px-5 font-bold capitalize ${statusF === s ? 'bg-cocoa-700 text-cream-50' : 'border border-cocoa-700/25'}`}>{s}</button>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">
          {DATE_FILTERS.map((d) => (
            <button key={d.key} onClick={() => setDateF(d.key)} className={`min-h-[48px] flex-1 rounded-2xl border px-3 font-bold ${dateF === d.key ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/25'}`}>{d.label}</button>
          ))}
        </div>
        {loading && <div className="skeleton mt-4 h-24 rounded-3xl" />}
        {!loading && filtered.length === 0 && (
          <p className="mt-4 rounded-3xl border border-cocoa-700/15 p-8 text-center text-lg">No orders match these filters.</p>
        )}
        <div className="mt-3 grid gap-2">
          {filtered.map((o) => {
            const f = fb[o.id] || { stars: 5, comment: '', sent: false, busy: false };
            const isDone = o.status === 'completed';
            return (
              <div key={o.id} className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-mono text-lg">{o.order_code}</strong>
                  <span className="rounded-full bg-cocoa-700/10 px-3 py-1 text-sm font-bold capitalize">{o.status}</span>
                  <span className="text-sm opacity-60">{new Date(o.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <strong className="ml-auto text-xl">{thb(o.total)}</strong>
                </div>
                <p className="mt-1 opacity-80">{o.items.map((l) => `${l.qty}× ${l.name}`).join(' · ')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={() => nav(`/track?code=${o.order_code}`)} className="inline-flex min-h-[52px] items-center gap-1 rounded-2xl border border-cocoa-700/25 px-5 font-bold">
                    Track <ArrowRight size={17} />
                  </button>
                  {isDone && (
                    <button onClick={() => reorder(o)} className="inline-flex min-h-[52px] items-center gap-1 rounded-2xl bg-cocoa-700 px-5 font-bold text-cream-50">
                      <RotateCcw size={17} /> Reorder
                    </button>
                  )}
                </div>
                {isDone && !f.sent && !String(o.notes || '').includes('[Feedback') && (
                  <div className="mt-3 rounded-2xl bg-cocoa-700/[0.06] p-3">
                    <p className="font-bold">How was it? Rate this order</p>
                    <div className="mt-1.5 flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} onClick={() => setFb((p) => ({ ...p, [o.id]: { ...f, stars: n } }))} className="flex h-12 w-12 items-center justify-center rounded-full" aria-label={`Rate ${n} stars`}>
                          <Star size={26} className={n <= (f.stars || 5) ? 'fill-amber-400 text-amber-400' : 'opacity-40'} />
                        </button>
                      ))}
                    </div>
                    <input
                      value={f.comment} onChange={(e) => setFb((p) => ({ ...p, [o.id]: { ...f, comment: e.target.value } }))}
                      placeholder="Say thanks or tell us more…"
                      className="mt-2 min-h-[52px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 outline-none"
                    />
                    <button onClick={() => sendFeedback(o)} disabled={f.busy} className="mt-2 min-h-[52px] w-full rounded-2xl bg-cocoa-700 font-bold text-cream-50 disabled:opacity-50">
                      {f.busy ? 'Sending…' : 'Send feedback'}
                    </button>
                  </div>
                )}
                {(f.sent || String(o.notes || '').includes('[Feedback')) && (
                  <p className="mt-2 font-semibold text-green-800 dark:text-green-300">Thanks — we saved your rating with this order.</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {favItems.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-3xl font-semibold">My favorites</h2>
          <div className="mt-3 grid gap-2">
            {favItems.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-3 dark:bg-night-900">
                <img src={imgSrc(m.image_url)} alt="" loading="lazy" className="h-14 w-14 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{m.name}</p>
                  <p className="text-sm opacity-70">{thb(m.price)}{m.thai_name ? ` · ${m.thai_name}` : ''}</p>
                </div>
                <button onClick={() => nav(`/order?item=${m.id}`)} className="inline-flex min-h-[52px] items-center gap-1 rounded-2xl bg-cocoa-700 px-4 font-bold text-cream-50">
                  <ShoppingBag size={17} /> Order
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Link to="/" className="mt-6 inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-cocoa-700/30 px-6 text-lg font-bold">
        Back to home
      </Link>
    </main>
  );
}
