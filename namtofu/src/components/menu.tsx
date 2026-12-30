import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Flame, Heart, Leaf, Search, ShoppingBag, Snowflake, Soup, Star } from 'lucide-react';
import { addRecentSearch, getFavIds, getHeroOverride, getRecentSearches, imgSrc, num, thb, toggleFav, PLACEHOLDER_IMG, type MenuItem, type StoreSettings, type Topping } from '../lib/store';
import { useLang } from '../state';

/* ---------- skeletons (no spinners) ---------- */
export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[24px] border border-cocoa-700/10 bg-cream-50 dark:bg-night-900">
      <div className="skeleton aspect-[4/3]" />
      <div className="grid gap-2 p-4">
        <div className="skeleton h-6 w-3/4 rounded-full" />
        <div className="skeleton h-4 w-1/2 rounded-full" />
        <div className="skeleton h-12 w-full rounded-2xl" />
      </div>
    </div>
  );
}
export function MenuSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading menu">
      {Array.from({ length: count }).map((_, i) => <CardSkeleton key={i} />)}
    </div>
  );
}
export function PageSkeleton() {
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 py-8">
      <div className="skeleton h-64 rounded-[28px]" />
      <MenuSkeleton />
    </div>
  );
}
export function LinesSkeleton() {
  return (
    <div className="grid gap-2" aria-label="Loading">
      <div className="skeleton h-5 w-full rounded-full" />
      <div className="skeleton h-5 w-5/6 rounded-full" />
      <div className="skeleton h-5 w-2/3 rounded-full" />
    </div>
  );
}

/* ---------- hero ---------- */
export function Hero({ settings, bestSeller }: { settings: StoreSettings | null; bestSeller: MenuItem | null }) {
  const { t } = useLang();
  const [heroSrc, setHeroSrc] = useState(() => getHeroOverride() || '/images/hero.jpg');
  useEffect(() => {
    const onChange = () => setHeroSrc(getHeroOverride() || '/images/hero.jpg');
    window.addEventListener('storage', onChange);
    window.addEventListener('focus', onChange);
    return () => {
      window.removeEventListener('storage', onChange);
      window.removeEventListener('focus', onChange);
    };
  }, []);
  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 sm:pt-10">
      {settings?.announcement_html && (
        <div
          className="mb-4 rounded-2xl border border-cocoa-700/15 bg-amber-100/60 px-5 py-3 text-center text-base font-medium dark:bg-amber-200/10"
          dangerouslySetInnerHTML={{ __html: settings.announcement_html }}
        />
      )}
      <div className="grid items-center gap-6 lg:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <p className="inline-flex items-center gap-2 rounded-full bg-cocoa-700/10 px-4 py-2 text-sm font-bold text-cocoa-800 dark:text-cream-200">
            <Soup size={16} /> {t('freshToday')} · {settings?.hours_text || '7:00 AM – 2:00 PM'}
          </p>
          <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.05] sm:text-6xl">
            {t('heroTitleA')}<br />{t('heroTitleB')}
          </h1>
          <p className="mt-4 max-w-md text-xl opacity-85">
            {t('heroSub')}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-base font-medium opacity-80">
            <span className="inline-flex items-center gap-1.5"><Leaf size={18} /> Simple ingredients · Made fresh daily</span>
            <span className="inline-flex items-center gap-1.5"><Soup size={18} /> Warm. Gentle. Nourishing.</span>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row" data-tour="hero-order">
            <Link to="/order" className="inline-flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-2xl bg-cocoa-700 px-6 text-xl font-bold text-cream-50 shadow-lg transition hover:bg-cocoa-600 active:scale-[0.98] sm:flex-none sm:px-10">
              <ShoppingBag size={22} /> {t('orderNow')} <ArrowRight size={20} />
            </Link>
            <button
              onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-cocoa-700/30 px-6 text-xl font-bold"
            >
              {t('seeMenu')}
            </button>
          </div>
          <p className="mt-3 text-base opacity-70">{t('heroNote')}</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-cocoa-700 px-5 py-2.5 font-display text-lg font-semibold text-cream-50">
            Warm bowl, happy morning — สั่งง่ายใน 1 นาที!
          </p>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} className="relative">
          <img
            src={heroSrc}
            alt="Steaming bowl of fresh Nam Tofu"
            className="aspect-[4/3] w-full rounded-[28px] border border-cocoa-700/10 object-cover shadow-xl"
            fetchPriority="high"
            onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
          />
          {bestSeller && (
            <Link
              to={`/order?item=${bestSeller.id}`}
              className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-2xl bg-cream-50/95 p-3 text-left shadow-lg backdrop-blur transition hover:bg-cream-50 dark:bg-night-900/95 sm:right-auto"
            >
              <img src={imgSrc(bestSeller.image_url)} alt="" className="h-14 w-14 rounded-xl object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
              <span>
                <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-cocoa-600 dark:text-cream-300"><Star size={12} /> Best seller</span>
                <span className="block text-lg font-bold leading-tight">{bestSeller.name} · {thb(bestSeller.price)}</span>
              </span>
              <ArrowRight size={20} className="ml-2" />
            </Link>
          )}
        </motion.div>
      </div>
      <div className="mt-6 grid gap-2 rounded-[24px] border border-cocoa-700/15 bg-cream-50 p-4 text-center dark:bg-night-900 sm:grid-cols-3 sm:text-left">
        <p className="flex items-center justify-center gap-2 text-base font-semibold sm:justify-start"><ShoppingBag size={18} /> One-tap reorder for busy mornings</p>
        <p className="flex items-center justify-center gap-2 text-base font-semibold sm:justify-start"><Star size={18} /> Real photos · honest ฿ prices</p>
        <p className="flex items-center justify-center gap-2 text-base font-semibold sm:justify-start"><Clock size={18} /> Ready in ~12 min · Wua Lai Rd Soi 2</p>
      </div>
    </section>
  );
}

/* ---------- menu grid ---------- */
const CATS = [
  { key: 'all', label: 'Everything' },
  { key: 'bowls', label: 'Warm bowls' },
  { key: 'drinks', label: 'Soy milk' },
  { key: 'sides', label: 'Sides & sets' },
];

export function MenuGrid({
  items, loading, error, onRetry, onOrder,
}: {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOrder: (item: MenuItem) => void;
}) {
  const [cat, setCat] = useState('all');
  const [favs, setFavs] = useState<number[]>(() => getFavIds());
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());
  const toggleFavState = (id: number) => setFavs(toggleFav(id));
  const submitSearch = () => { if (q.trim()) setRecent(addRecentSearch(q.trim())); };
  const base = cat === 'all' ? items : cat === 'favs' ? items.filter((i) => favs.includes(i.id)) : items.filter((i) => i.category === cat);
  const shown = q.trim()
    ? base.filter((i) => `${i.name} ${i.thai_name || ''} ${i.short_tag || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    : base;
  const isNew = (m: MenuItem) => m.sort_order >= 7;
  const isTrending = (m: MenuItem) => m.id === 4 || (m.is_best_seller && m.id !== 1);
  return (
    <section id="menu" data-tour="menu" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10">
      <p className="text-center text-sm font-bold uppercase tracking-[0.3em] text-cocoa-600 dark:text-cream-300">— Menu —</p>
      <h2 className="mt-1 text-center font-display text-4xl font-semibold">Our signature bowls</h2>
      <p className="mt-2 text-center text-lg opacity-75">Tap a photo to start your 1-minute order</p>
      <form
        onSubmit={(e) => { e.preventDefault(); submitSearch(); }}
        className="mx-auto mt-4 flex max-w-xl gap-2"
        role="search"
        aria-label="Search menu"
      >
        <div className="relative flex-1">
          <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={submitSearch}
            placeholder="Search bowls, soy milk… (เช่น เต้าฮวย)"
            className="min-h-[56px] w-full rounded-2xl border border-cocoa-700/25 bg-cream-50 pl-12 pr-4 text-lg outline-none focus:border-cocoa-700 dark:bg-night-900"
          />
        </div>
        {q && (
          <button type="button" onClick={() => setQ('')} className="min-h-[56px] rounded-2xl border border-cocoa-700/25 px-5 font-bold">
            Clear
          </button>
        )}
      </form>
      {recent.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-sm font-semibold opacity-60"><Clock size={14} /> Recent:</span>
          {recent.map((r) => (
            <button key={r} onClick={() => setQ(r)} className="rounded-full border border-cocoa-700/25 px-3.5 py-1.5 text-sm font-semibold hover:bg-cocoa-700/10">
              {r}
            </button>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Menu categories">
        {[...CATS, { key: 'favs', label: '♥ Favorites' }].map((c) => (
          <button
            key={c.key}
            role="tab"
            aria-selected={cat === c.key}
            onClick={() => setCat(c.key)}
            className={`min-h-[52px] rounded-full px-6 text-lg font-semibold transition ${cat === c.key ? 'bg-cocoa-700 text-cream-50' : 'border border-cocoa-700/25 hover:bg-cocoa-700/10'}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {loading && <MenuSkeleton />}
        {!loading && error && (
          <div className="rounded-3xl border border-red-400/30 bg-red-50 p-8 text-center dark:bg-red-950/20">
            <p className="text-xl font-bold">We could not load the menu.</p>
            <p className="mt-1 opacity-75">{error}</p>
            <button onClick={onRetry} className="mt-4 min-h-[56px] rounded-2xl bg-cocoa-700 px-8 text-lg font-bold text-cream-50">Try again</button>
          </div>
        )}
        {!loading && !error && shown.length === 0 && (
          <p className="rounded-3xl border border-cocoa-700/15 p-10 text-center text-xl">No dishes here yet — please check back soon.</p>
        )}
        {!loading && !error && shown.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((item, idx) => {
              const soldOut = !item.is_available || num(item.stock_qty) <= 0;
              const low = !soldOut && num(item.stock_qty) <= num(item.low_stock_threshold);
              return (
                <motion.article
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.35, delay: (idx % 3) * 0.06 }}
                  className="overflow-hidden rounded-[24px] border border-cocoa-700/10 bg-cream-50 shadow-sm transition hover:shadow-md dark:bg-night-900"
                >
                  <button onClick={() => !soldOut && onOrder(item)} className="block w-full text-left" aria-label={`Order ${item.name}`}>
                    <div className="relative">
                      <img
                        src={imgSrc(item.image_url)} alt={item.name} loading="lazy" decoding="async"
                        className="aspect-[4/3] w-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
                      />
                      <div className="absolute left-3 top-3 flex gap-2">
                        {item.is_best_seller && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-cocoa-900/85 px-3 py-1.5 text-sm font-bold text-amber-200"><Star size={14} /> Best seller</span>
                        )}
                        {soldOut && <span className="rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white">Sold out</span>}
                        {!soldOut && isNew(item) && <span className="rounded-full bg-green-600 px-3 py-1.5 text-sm font-bold text-white">New</span>}
                        {!soldOut && isTrending(item) && <span className="rounded-full bg-sky-600 px-3 py-1.5 text-sm font-bold text-white">Trending</span>}
                        {!soldOut && low && <span className="rounded-full bg-amber-500/90 px-3 py-1.5 text-sm font-bold text-white">Only {item.stock_qty} left</span>}
                      </div>
                      <div className="absolute right-3 top-3 flex gap-1.5">
                        {item.serves_hot && <span className="rounded-full bg-cream-50/90 p-2 text-cocoa-800" title="Served hot"><Flame size={16} /></span>}
                        {item.serves_iced && <span className="rounded-full bg-cream-50/90 p-2 text-sky-700" title="Served iced"><Snowflake size={16} /></span>}
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xl font-bold leading-tight">{item.name}</h3>
                          {item.thai_name && <p className="text-base opacity-60">{item.thai_name}</p>}
                        </div>
                        <p className="shrink-0 rounded-full bg-cocoa-700/10 px-3 py-1.5 text-lg font-bold">{thb(item.price)}</p>
                      </div>
                      {item.short_tag && <p className="mt-1 text-base opacity-75">{item.short_tag}</p>}
                    </div>
                  </button>
                  <div className="flex gap-2 px-4 pb-4">
                    <button
                      onClick={() => toggleFavState(item.id)}
                      aria-label={favs.includes(item.id) ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
                      aria-pressed={favs.includes(item.id)}
                      className={`flex min-h-[56px] w-[60px] shrink-0 items-center justify-center rounded-2xl border-2 transition active:scale-95 ${favs.includes(item.id) ? 'border-red-400 bg-red-500/10' : 'border-cocoa-700/25'}`}
                    >
                      <Heart size={22} className={favs.includes(item.id) ? 'fill-red-500 text-red-500' : 'opacity-60'} />
                    </button>
                    <button
                      onClick={() => onOrder(item)}
                      disabled={soldOut}
                      className="flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl bg-cocoa-700 text-lg font-bold text-cream-50 transition hover:bg-cocoa-600 active:scale-[0.98] disabled:opacity-40"
                    >
                      <ShoppingBag size={20} /> {soldOut ? 'Sold out' : `Order · ${thb(item.price)}`}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- toppings strip ---------- */
export function ToppingsStrip({ toppings, loading }: { toppings: Topping[]; loading: boolean }) {
  if (!loading && toppings.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-10">
      <h2 className="text-center font-display text-3xl font-semibold">Make it yours with toppings</h2>
      <p className="mt-1 text-center text-lg opacity-75">Pick extras in step 4 of your order · {thb(8)}–{thb(12)} each</p>
      {loading ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {toppings.map((t) => (
            <div key={t.id} className="overflow-hidden rounded-3xl border border-cocoa-700/10 bg-cream-50 dark:bg-night-900">
              <img src={imgSrc(t.image_url)} alt={t.name} loading="lazy" decoding="async" className="aspect-square w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
              <div className="p-3 text-center">
                <p className="font-bold leading-tight">{t.name}</p>
                <p className="text-sm font-semibold text-cocoa-600 dark:text-cream-300">+{thb(t.price)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
