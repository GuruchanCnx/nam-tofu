import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Clock, Gift, Heart, Leaf, LogIn, Search, ShoppingBag, Sunrise, User } from 'lucide-react';
import supabase from './lib/supabase';
import { askNotifyPermission, chime, notify } from './lib/notify';
import {
  api, bustCache, fetchCached, getLastOrder, getMyOrders, getStamps, getUsual, redeemStamps, STAMPS_GOAL, thb, TTL_MENU,
  type MenuItem, type Order, type StoreSettings, type Topping,
} from './lib/store';
import { useAuth, useOrder, useTour } from './state';
import { PickupCard } from './components/chrome';
import { Hero, MenuGrid, ToppingsStrip } from './components/menu';
import { OrderFlow } from './components/order';
import { OrderStatusTracker } from './components/tracker';
import { useToast } from './components/toast';

/* ================= HOME ================= */
export function HomePage() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();

  const load = useCallback(async (useCache = true) => {
    setError(null);
    try {
      const fetcher = async () => {
        const [m, t, s] = await Promise.all([api.menuList(), api.toppingsList(), api.settingsGet()]);
        return { m, t, s };
      };
      if (useCache) {
        const cached = await fetchCached('ntw_home', TTL_MENU, fetcher);
        setMenu(cached.m); setToppings(cached.t); setSettings(cached.s);
      } else {
        const fresh = await fetcher();
        setMenu(fresh.m); setToppings(fresh.t); setSettings(fresh.s);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load(true);
    const img = new Image();
    img.src = '/images/hero.jpg';
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('storefront-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => { bustCache('ntw_'); load(false); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, () => { bustCache('ntw_'); load(false); })
        .subscribe();
    } catch { /* realtime optional */ }
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [load]);

  const bestSeller = menu.find((m) => m.is_best_seller && m.is_available) || menu[0] || null;

  return (
    <main>
      <Hero settings={settings} bestSeller={bestSeller} />
      <MenuGrid items={menu} loading={loading} error={error} onRetry={() => { setLoading(true); load(false); }} onOrder={(item) => nav(`/order?item=${item.id}`)} />
      <BestSellers items={menu} loading={loading} onOrder={(item) => nav(`/order?item=${item.id}`)} />
      <ToppingsStrip toppings={toppings} loading={loading} />
      <PickupCard settings={settings} />
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: Leaf, title: 'Simple ingredients', body: 'Soy, ginger, cane sugar. Nothing strange, ever.' },
            { icon: Sunrise, title: 'Made fresh daily', body: 'We start before sunrise so your bowl is warm.' },
            { icon: Heart, title: 'For kids & grandparents', body: 'Soft textures, gentle sweetness, big smiles.' },
          ].map((c) => (
            <div key={c.title} className="rounded-[24px] border border-cocoa-700/15 bg-cream-50 p-6 text-center dark:bg-night-900">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cocoa-700/10"><c.icon size={28} /></span>
              <h3 className="mt-3 font-display text-2xl font-semibold">{c.title}</h3>
              <p className="mt-1 text-lg opacity-75">{c.body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

/* ================= BEST SELLERS ================= */
export function BestSellers({ items, loading, onOrder }: { items: MenuItem[]; loading: boolean; onOrder: (item: MenuItem) => void }) {
  if (loading) return null;
  const best = items.filter((m) => m.is_best_seller && m.is_available);
  if (best.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-10" aria-label="Best sellers">
      <h2 className="text-center font-display text-3xl font-semibold">Best sellers this week</h2>
      <p className="mt-1 text-center text-lg opacity-75">The bowls Chiang Mai keeps coming back for</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {best.map((m) => (
          <button
            key={m.id}
            onClick={() => onOrder(m)}
            className="flex items-center gap-3 rounded-3xl border-2 border-amber-500/50 bg-cream-50 p-3 text-left transition hover:shadow-md active:scale-[0.98] dark:bg-night-900"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 font-display text-2xl">★</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-bold">{m.name}</span>
              <span className="block text-sm opacity-70">{thb(m.price)}{m.thai_name ? ` · ${m.thai_name}` : ''}</span>
            </span>
            <ArrowRight size={20} className="shrink-0" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* ================= ORDER ================= */
export function OrderPage() {
  const [params] = useSearchParams();
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [presetNote, setPresetNote] = useState<string | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const { patch, reset } = useOrder();

  useEffect(() => { reset(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      try {
        const cached = await fetchCached('ntw_home', TTL_MENU, async () => {
          const [m, t, s] = await Promise.all([api.menuList(), api.toppingsList(), api.settingsGet()]);
          return { m, t, s };
        });
        setMenu(cached.m); setToppings(cached.t); setSettings(cached.s);
        const itemParam = params.get('item');
        const preset = params.get('preset');
        if (itemParam) { setItemId(Number(itemParam)); }
        else if (preset) {
          if (preset === 'bestseller') {
            const best = cached.m.find((m: MenuItem) => m.is_best_seller && m.is_available) || cached.m[0];
            if (best) { setItemId(best.id); setPresetNote(`Best seller: ${best.name} — great choice!`); }
          } else if (preset === 'usual' || preset === 'again') {
            const usual = getUsual();
            if (usual) {
              const found = cached.m.find((m: MenuItem) => m.id === usual.itemId);
              if (found) {
                setItemId(found.id);
                const tq: Record<number, number> = {};
                usual.toppingIds.forEach((id) => { tq[id] = 1; });
                patch({ itemId: found.id, temp: usual.temp, size: usual.size, sweetness: usual.sweetness, toppingQty: tq });
                const last = getLastOrder();
                setPresetNote(preset === 'usual' ? `Welcome back! Your usual: ${usual.itemName}.` : last ? `Repeating ${last.code}: ${last.itemName} (${thb(last.total)}).` : `Your usual: ${usual.itemName}.`);
              }
            } else {
              setPresetNote('No saved order on this device yet — pick any bowl to start.');
            }
          }
        }
      } catch { /* keep empty */ } finally { setLoading(false); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="pb-28">
      <div className="mx-auto max-w-3xl px-4 pt-4">
        <Link to="/" className="font-bold text-cocoa-600 underline dark:text-cream-300">← Back to home</Link>
      </div>
      {presetNote && (
        <div className="mx-auto mt-3 max-w-3xl px-4">
          <p className="rounded-2xl border border-cocoa-700/15 bg-amber-100/60 px-5 py-3 text-center text-lg font-medium dark:bg-amber-200/10">{presetNote}</p>
        </div>
      )}
      <OrderFlow menu={menu} toppings={toppings} settings={settings} initialItemId={itemId} loading={loading} />
    </main>
  );
}

/* ================= TRACK ================= */
const STAGES = ['pending', 'preparing', 'ready', 'completed'];
const STAGE_LABEL: Record<string, string> = { pending: 'We got it!', preparing: 'Making your bowl', ready: 'Ready for pickup 🎉', completed: 'Picked up', cancelled: 'Cancelled' };

export function TrackPage() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get('code') || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myCodes] = useState<string[]>(() => getMyOrders());
  const { push } = useToast();

  const find = useCallback(async (c: string) => {
    const clean = c.trim().toUpperCase();
    if (!clean) return;
    setLoading(true); setError(null); setOrder(null);
    try {
      const list = await api.ordersList(`?code=${encodeURIComponent(clean)}`);
      if (!list || list.length === 0) setError(`We could not find "${clean}". Check the code and try again.`);
      else setOrder(list[0]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not look up your order.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (params.get('code')) find(params.get('code') as string); }, [find, params]);

  useEffect(() => {
    if (!order) return;
    askNotifyPermission();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(`track-${order.order_code}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `order_code=eq.${order.order_code}` }, (payload) => {
          const next = payload.new as Order;
          setOrder(next);
          if (next.status === 'preparing') {
            push('Cooking started', `${next.order_code} is now in progress.`);
            notify('Cooking started', `${next.order_code} is now in progress.`);
          }
          if (next.status === 'ready') {
            chime('ready');
            push('Your bowl is ready!', `${next.order_code} — come to the front of our home.`);
            notify('Your bowl is ready!', `${next.order_code} — come to the front of our home.`);
          }
        })
        .subscribe();
    } catch { /* optional */ }
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [order?.order_code]); // eslint-disable-line react-hooks/exhaustive-deps

  const stageIdx = order ? STAGES.indexOf(order.status) : -1;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 pb-28">
      <h1 className="font-display text-4xl font-semibold">Track your bowl</h1>
      <p className="mt-1 text-lg opacity-75">Type your pickup code, e.g. <strong>NT-8K21</strong></p>
      <form onSubmit={(e) => { e.preventDefault(); find(code); }} className="mt-4 flex gap-2">
        <input
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="NT-..."
          className="min-h-[60px] flex-1 rounded-2xl border-2 border-cocoa-700/30 bg-cream-50 px-5 font-mono text-2xl font-bold tracking-widest outline-none focus:border-cocoa-700 dark:bg-night-900"
        />
        <button type="submit" className="inline-flex min-h-[60px] items-center gap-2 rounded-2xl bg-cocoa-700 px-6 text-xl font-bold text-cream-50">
          <Search size={20} /> Find
        </button>
      </form>
      {myCodes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="py-2 font-semibold opacity-70">My recent:</span>
          {myCodes.map((c) => (
            <button key={c} onClick={() => { setCode(c); find(c); }} className="rounded-full border border-cocoa-700/25 px-4 py-2 font-mono font-bold hover:bg-cocoa-700/10">{c}</button>
          ))}
        </div>
      )}
      <LoyaltyCard />
      {loading && <p className="mt-6 rounded-3xl border border-cocoa-700/15 p-8 text-center text-xl">Looking for your order…</p>}
      {error && <p className="mt-6 rounded-3xl bg-red-500/15 p-6 text-center text-xl font-semibold text-red-800 dark:text-red-200">{error}</p>}
      {order && (
        <div className="mt-6 grid gap-3">
          <div className={`rounded-3xl p-6 text-center ${order.status === 'ready' ? 'bg-green-600 text-white' : order.status === 'cancelled' ? 'bg-red-500/15' : 'bg-cocoa-700 text-cream-50'}`}>
            <p className="flex items-center justify-center gap-2 text-lg opacity-90"><Clock size={18} /> {order.order_code}</p>
            <p className="mt-1 font-display text-4xl font-semibold">{STAGE_LABEL[order.status] || order.status}</p>
            {order.status === 'ready' && <p className="mt-1 text-lg">Come to the front of our home — your bowl is waiting!</p>}
          </div>
          <OrderStatusTracker order={order} />
          {order.status !== 'cancelled' && (
            <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
              <div className="flex items-center">
                {STAGES.map((s, i) => (
                  <div key={s} className="flex flex-1 items-center last:flex-none">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-full font-bold ${i <= stageIdx ? 'bg-cocoa-700 text-cream-50' : 'bg-cocoa-700/15 opacity-60'}`}>
                      {i <= stageIdx ? <BadgeCheck size={20} /> : i + 1}
                    </span>
                    {i < STAGES.length - 1 && <span className={`mx-1 h-1.5 flex-1 rounded-full ${i < stageIdx ? 'bg-cocoa-700' : 'bg-cocoa-700/15'}`} />}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex">
                {STAGES.map((s) => <span key={s} className="flex-1 text-center text-sm font-bold last:flex-none">{STAGE_LABEL[s].split(' ').slice(0, 2).join(' ')}</span>)}
              </div>
            </div>
          )}
          <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 text-lg dark:bg-night-900">
            {order.items.map((line, i) => (
              <div key={i} className="border-b border-cocoa-700/10 py-2 last:border-0">
                <p className="font-bold">{line.qty}× {line.name} <span className="font-normal opacity-70">({line.temp} · {line.size}{line.sweetness !== '—' && ` · ${line.sweetness}`})</span></p>
                {line.toppings?.length > 0 && <p className="opacity-75">+ {line.toppings.map((t) => `${t.qty}× ${t.name}`).join(', ')}</p>}
              </div>
            ))}
            <p className="mt-2 flex justify-between text-2xl font-bold"><span>Total</span><span>{thb(order.total)}</span></p>
            <p className="opacity-75">Pickup: {order.pickup_time} · {order.payment_status === 'paid' ? 'Paid' : 'Pay at pickup'}</p>
          </div>
          <Link to="/order" className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-cocoa-700/30 text-lg font-bold">
            <ShoppingBag size={20} /> Order another bowl <ArrowRight size={18} />
          </Link>
        </div>
      )}
      {!order && !loading && !error && (
        <div className="mt-6 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-8 text-center dark:bg-night-900">
          <p className="text-xl">No order yet? Warm bowls are one minute away.</p>
          <Link to="/order" className="mt-4 inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-cocoa-700 px-8 text-lg font-bold text-cream-50">Start an order <ArrowRight size={18} /></Link>
        </div>
      )}
    </main>
  );
}

/* ================= LOYALTY ================= */
export function LoyaltyCard() {
  const [stamps, setStamps] = useState(() => getStamps());
  useEffect(() => {
    setStamps(getStamps());
    const onFocus = () => setStamps(getStamps());
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
  const done = stamps >= STAMPS_GOAL;
  return (
    <div className="mt-4 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
      <p className="flex items-center gap-2 text-lg font-bold"><Gift size={20} /> Morning stamps — {stamps}/{STAMPS_GOAL}</p>
      <div className="mt-2 flex gap-1.5" aria-label={`${stamps} of ${STAMPS_GOAL} stamps`}>
        {Array.from({ length: STAMPS_GOAL }).map((_, i) => (
          <span key={i} className={`flex h-10 w-10 items-center justify-center rounded-full text-lg ${i < stamps ? 'bg-cocoa-700 text-cream-50' : 'bg-cocoa-700/15 opacity-60'}`}>
            {i < stamps ? '●' : '○'}
          </span>
        ))}
      </div>
      <p className="mt-2 opacity-75">{done ? 'You earned a FREE topping! Show this screen at pickup.' : `${STAMPS_GOAL - stamps} more bowl${STAMPS_GOAL - stamps > 1 ? 's' : ''} for a free topping. Stamps are saved on this device.`}</p>
      {done && (
        <button onClick={() => { redeemStamps(); setStamps(0); }} className="mt-3 min-h-[52px] w-full rounded-2xl border-2 border-cocoa-700/40 font-bold">
          Claim at counter (staff taps to reset)
        </button>
      )}
    </div>
  );
}

/* ================= LOGIN ================= */
export function LoginPage() {
  const { user, login, socialLogin, loading } = useAuth();
  const { start } = useTour();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();

  if (user) return <Navigate to="/admin" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try { await login(username.trim(), password); nav('/admin'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Login failed'); }
  };
  const quick = async (u: string, p: string) => {
    setUsername(u); setPassword(p); setError(null);
    try { await login(u, p); nav('/admin'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Login failed'); }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-10 pb-28">
      <div className="rounded-[28px] border border-cocoa-700/15 bg-cream-50 p-6 shadow-sm dark:bg-night-900 sm:p-8">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-cocoa-700/10"><User size={32} /></span>
        <h1 className="mt-3 text-center font-display text-3xl font-semibold">Staff login</h1>
        <p className="mt-1 text-center text-lg opacity-75">Simple demo login — pick a role below</p>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <label className="grid gap-1 text-lg font-bold">Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin or staff" autoComplete="username" className="min-h-[56px] rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-xl font-normal outline-none focus:border-cocoa-700" />
          </label>
          <label className="grid gap-1 text-lg font-bold">Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete="current-password" className="min-h-[56px] rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-xl font-normal outline-none focus:border-cocoa-700" />
          </label>
          {error && <p className="rounded-2xl bg-red-500/15 p-3 text-center font-semibold text-red-800 dark:text-red-200">{error}</p>}
          <button type="submit" disabled={loading} className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-cocoa-700 text-xl font-bold text-cream-50 disabled:opacity-50">
            <LogIn size={20} /> {loading ? 'Checking...' : 'Login'}
          </button>
        </form>
        <div className="my-4 flex items-center gap-3 opacity-60"><span className="h-px flex-1 bg-cocoa-700/30" /><span className="font-bold">or one-tap demo</span><span className="h-px flex-1 bg-cocoa-700/30" /></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button onClick={() => quick('admin', 'admin123')} disabled={loading} className="min-h-[60px] rounded-2xl border-2 border-cocoa-700/40 px-4 py-2 text-left transition hover:bg-cocoa-700/10 disabled:opacity-50">
            <span className="block font-bold">Login as Admin</span><span className="block text-sm opacity-70">Full access · menu, stock, settings</span>
          </button>
          <button onClick={() => quick('staff', 'staff123')} disabled={loading} className="min-h-[60px] rounded-2xl border-2 border-cocoa-700/40 px-4 py-2 text-left transition hover:bg-cocoa-700/10 disabled:opacity-50">
            <span className="block font-bold">Login as Staff</span><span className="block text-sm opacity-70">POS · orders · stock counts</span>
          </button>
        </div>
        <div className="my-4 flex items-center gap-3 opacity-60"><span className="h-px flex-1 bg-cocoa-700/30" /><span className="font-bold">or continue with</span><span className="h-px flex-1 bg-cocoa-700/30" /></div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { key: 'google', label: 'Google', mark: 'G' },
            { key: 'apple', label: 'Apple', mark: '◍' },
            { key: 'line', label: 'LINE', mark: 'L' },
          ].map((p) => (
            <button
              key={p.key}
              onClick={() => { try { socialLogin(`Guest (${p.label})`, p.key); nav('/admin'); } catch (e) { setError(e instanceof Error ? e.message : 'Login failed'); } }}
              disabled={loading}
              className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-cocoa-700/40 font-bold transition hover:bg-cocoa-700/10 disabled:opacity-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cocoa-700 text-sm text-cream-50">{p.mark}</span>
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-xs opacity-60">Demo social login — creates a guest staff session on this device.</p>
        <button onClick={() => start('admin')} className="mt-4 w-full text-center font-bold text-cocoa-600 underline dark:text-cream-300">Take the admin tour first</button>
        <p className="mt-3 rounded-2xl bg-cocoa-700/[0.07] p-3 text-center text-sm opacity-80">Demo accounts — admin / admin123 · staff / staff123<br />Suppliers & family: ask Mali for the real password.</p>
      </div>
    </main>
  );
}
