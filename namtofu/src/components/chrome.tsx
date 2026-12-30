import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sun, Moon, MapPin, Clock, Phone, ShoppingBag, Star, RotateCcw, Heart,
  User, LogOut, ChevronLeft, ChevronRight, Navigation, Store, Info, Menu, X,
  Languages, Soup, ArrowRight, ExternalLink, Sparkles,
} from 'lucide-react';
import { useAuth, useLang, useTheme, useTour } from '../state';
import type { StoreSettings } from '../lib/store';

/* ---------- logo mark ---------- */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-cocoa-700 text-cream-100 dark:bg-cream-100 dark:text-cocoa-900 shrink-0"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Soup size={size * 0.55} />
    </span>
  );
}

/* ---------- header ---------- */
export function Header() {
  const { theme, toggle } = useTheme();
  const { user, logout } = useAuth();
  const { start } = useTour();
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  const scrollToHash = (hash: string) => {
    document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const goHash = (hash: string) => {
    setOpen(false);
    if (loc.pathname !== '/') { nav('/'); setTimeout(() => scrollToHash(hash), 250); }
    else scrollToHash(hash);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cocoa-700/10 bg-cream-100/90 backdrop-blur dark:bg-night-950/90">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-3" aria-label="Nam Tofu Wanchai home">
          <LogoMark />
          <span>
            <span className="block font-display text-xl leading-tight font-semibold">Nam Tofu <span className="text-cocoa-600 dark:text-cream-300">Wanchai</span></span>
            <span className="block text-xs text-cocoa-700/70 dark:text-cream-100/60">{t('tagline')}</span>
          </span>
        </Link>
        <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Main">
          <Link to="/" className="rounded-full px-4 py-2.5 text-base font-medium hover:bg-cocoa-700/10">{t('home')}</Link>
          <button onClick={() => goHash('menu')} className="rounded-full px-4 py-2.5 text-base font-medium hover:bg-cocoa-700/10">{t('menu')}</button>
          <button onClick={() => goHash('visit')} className="rounded-full px-4 py-2.5 text-base font-medium hover:bg-cocoa-700/10">{t('visit')}</button>
          <Link to="/track" data-tour="track" className="rounded-full px-4 py-2.5 text-base font-medium hover:bg-cocoa-700/10">{t('track')}</Link>
          <Link to="/profile" className="rounded-full px-4 py-2.5 text-base font-medium hover:bg-cocoa-700/10">Profile</Link>
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <button
            onClick={() => setLang(lang === 'EN' ? 'TH' : 'EN')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-cocoa-700/20 px-3 text-sm font-semibold"
            aria-label="Switch language"
          >
            <Languages size={16} /> {lang === 'EN' ? 'EN · ไทย' : 'ไทย · EN'}
          </button>
          <button
            onClick={toggle}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-cocoa-700/20 px-3 text-sm font-semibold"
            aria-label="Toggle light and dark theme"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            {theme === 'light' ? t('dark') : t('light')}
          </button>
          <button
            onClick={() => start('customer')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-cocoa-700/20 px-3 text-sm font-semibold"
          >
            <Info size={16} /> {t('tour')}
          </button>
          {user ? (
            <Link to="/admin" className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cocoa-700 px-4 text-sm font-semibold text-cream-50">
              <User size={16} /> {user.display_name}
            </Link>
          ) : (
            <Link to="/login" className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cocoa-700 px-4 text-sm font-semibold text-cream-50">
              <User size={16} /> {t('staffLogin')}
            </Link>
          )}
        </div>
        <button className="ml-auto inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-cocoa-700/20 md:hidden" onClick={() => setOpen(!open)} aria-label="Open menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div role="menu" aria-label="Site menu" className="absolute inset-x-3 top-full z-50 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-3 shadow-2xl dark:bg-night-900 md:hidden">
          <div className="grid gap-1.5">
            <Link to="/" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 text-lg font-medium hover:bg-cocoa-700/10">Home</Link>
            <button onClick={() => goHash('menu')} className="rounded-2xl px-4 py-3 text-left text-lg font-medium hover:bg-cocoa-700/10">Menu</button>
            <button onClick={() => goHash('visit')} className="rounded-2xl px-4 py-3 text-left text-lg font-medium hover:bg-cocoa-700/10">Visit us</button>
            <Link to="/track" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 text-lg font-medium hover:bg-cocoa-700/10">Track order</Link>
            <Link to="/profile" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 text-lg font-medium hover:bg-cocoa-700/10">My profile</Link>
            <Link to="/order" onClick={() => setOpen(false)} className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-cocoa-700 px-4 text-lg font-semibold text-cream-50">
              <ShoppingBag size={20} /> Order now
            </Link>
            <div className="flex gap-2">
              <button onClick={toggle} className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl border border-cocoa-700/20 font-semibold">
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />} {theme === 'light' ? 'Dark mode' : 'Light mode'}
              </button>
              <button onClick={() => { setOpen(false); start('customer'); }} className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl border border-cocoa-700/20 font-semibold">
                <Info size={18} /> Tour
              </button>
            </div>
            {user ? (
              <div className="flex gap-2">
                <Link to="/admin" onClick={() => setOpen(false)} className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-cocoa-700 font-semibold text-cream-50">
                  <Store size={18} /> Open admin
                </Link>
                <button onClick={() => { logout(); setOpen(false); }} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-cocoa-700/20 px-4 font-semibold">
                  <LogOut size={18} /> Out
                </button>
              </div>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-cocoa-700/20 font-semibold">
                <User size={18} /> Staff login
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------- sticky quick-order bar ---------- */
export function QuickOrderBar() {
  const nav = useNavigate();
  const { t } = useLang();
  const items = [
    { key: 'usual', icon: Heart, title: t('yourUsual'), sub: t('oneTap') },
    { key: 'bestseller', icon: Star, title: t('bestSeller'), sub: t('mostLoved') },
    { key: 'again', icon: RotateCcw, title: t('orderAgain'), sub: t('repeatLast') },
  ] as const;
  return (
    <div data-tour="quick-bar" className="fixed inset-x-0 bottom-[84px] z-40 px-3 pb-3 sm:bottom-0" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
      <div className="mx-auto grid max-w-3xl grid-cols-3 gap-2 rounded-3xl border border-cocoa-700/15 bg-cream-50/95 p-2 shadow-xl backdrop-blur dark:bg-night-900/95">
        {items.map((it) => (
          <button
            key={it.key}
            onClick={() => nav(`/order?preset=${it.key}`)}
            className="flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-cocoa-700/[0.07] px-2 py-2 transition hover:bg-cocoa-700/[0.14] active:scale-[0.98] dark:bg-cream-100/10"
          >
            <it.icon size={22} className="text-cocoa-700 dark:text-cream-200" />
            <span className="text-sm font-bold leading-tight sm:text-base">{it.title}</span>
            <span className="hidden text-xs opacity-70 sm:block">{it.sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- one-hand mobile nav ---------- */
export function MobileNav() {
  const loc = useLocation();
  const items = [
    { to: '/', icon: Store, label: 'Home' },
    { to: '/order', icon: ShoppingBag, label: 'Order' },
    { to: '/track', icon: Navigation, label: 'Track' },
    { to: '/profile', icon: User, label: 'Me' },
  ];
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 px-3 md:hidden" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5 rounded-3xl border border-cocoa-700/15 bg-cream-50/95 p-1.5 shadow-xl backdrop-blur dark:bg-night-900/95">
        {items.map((it) => {
          const active = it.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(it.to);
          return (
            <Link
              key={it.to}
              to={it.to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-2xl font-bold transition active:scale-95 ${active ? 'bg-cocoa-700 text-cream-50' : 'hover:bg-cocoa-700/10'}`}
            >
              <it.icon size={22} />
              <span className="text-xs">{it.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ---------- pickup location card ---------- */
export function PickupCard({ settings }: { settings: StoreSettings | null }) {
  const BRANCH = 'Wua Lai Road Soi 2 (สาขาถนนวัวลาย ซอย 2)';
  const address = settings?.address || '15/4 Soi 2, Walai Road, Tambol Haiya, Amphoe Muang, Chiang Mai';
  let coords: { lat: string; lng: string } | null = null;
  try {
    const raw = localStorage.getItem('ntw_coords');
    if (raw) { const p = JSON.parse(raw); if (p.lat && p.lng) coords = p; }
  } catch { /* ignore */ }
  const mapsUrl = coords
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${BRANCH} ${address}`)}`;
  return (
    <section id="visit" data-tour="pickup" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-4">
      <div className="overflow-hidden rounded-[28px] border border-cocoa-700/15 bg-cream-50 shadow-sm dark:bg-night-900">
        <div className="grid md:grid-cols-2">
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${settings?.is_open === false ? 'bg-red-500/15 text-red-700 dark:text-red-300' : 'bg-green-600/15 text-green-800 dark:text-green-300'}`}>
                <span className="h-2 w-2 rounded-full bg-current" />
                {settings?.is_open === false ? 'Closed today' : 'Open now'}
              </span>
              <span className="text-sm font-medium opacity-70">One pickup spot · สาขาเดียว</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-semibold">Pick up your bowl</h2>
            <p className="mt-1 inline-flex rounded-full bg-cocoa-700/10 px-4 py-1.5 text-base font-bold">Wua Lai Road Soi 2 (สาขาถนนวัวลาย ซอย 2)</p>
            <ul className="mt-5 grid gap-4 text-lg">
              <li className="flex gap-3">
                <MapPin size={24} className="mt-1 shrink-0 text-cocoa-600 dark:text-cream-300" />
                <span><strong>Find us:</strong> {address}</span>
              </li>
              <li className="flex gap-3">
                <Clock size={24} className="mt-1 shrink-0 text-cocoa-600 dark:text-cream-300" />
                <span><strong>Hours:</strong> {settings?.hours_text || 'Every day · 7:00 AM – 2:00 PM'}</span>
              </li>
              <li className="flex gap-3">
                <Store size={24} className="mt-1 shrink-0 text-cocoa-600 dark:text-cream-300" />
                <span><strong>Look for:</strong> {settings?.pickup_note || 'Pickup at the front of our home — the little Nam Tofu sign by the gate.'}</span>
              </li>
              {settings?.phone && (
                <li className="flex gap-3">
                  <Phone size={24} className="mt-1 shrink-0 text-cocoa-600 dark:text-cream-300" />
                  <a className="font-semibold underline" href={`tel:${settings.phone}`}>{settings.phone}</a>
                </li>
              )}
            </ul>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl bg-cocoa-700 px-5 text-lg font-semibold text-cream-50">
                <Navigation size={20} /> Get directions
              </a>
              {settings?.phone && (
                <a href={`tel:${settings.phone}`} className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-cocoa-700/30 px-5 text-lg font-semibold">
                  <Phone size={20} /> Call us
                </a>
              )}
            </div>
          </div>
          <div className="relative min-h-[280px] bg-[radial-gradient(circle_at_50%_35%,#EADCC3_0%,#DCC9A6_45%,#C9B189_100%)] dark:bg-[radial-gradient(circle_at_50%_35%,#3A2C20_0%,#2A211A_55%,#1D1611_100%)]">
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(#8A5A36 1px, transparent 1px), linear-gradient(90deg, #8A5A36 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cocoa-700 text-cream-50 shadow-lg">
                <MapPin size={30} />
              </span>
              <p className="mt-3 rounded-full bg-cream-50/90 px-4 py-2 text-sm font-bold text-cocoa-900 shadow dark:bg-night-900/90 dark:text-cream-100">
                Wua Lai Rd Soi 2 · สาขาถนนวัวลาย ซอย 2
              </p>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-full bg-cocoa-900/80 px-4 py-2 text-sm font-semibold text-cream-50">
                Open in Google Maps <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- footer ---------- */
export function Footer() {
  return (
    <footer className="mt-10 border-t border-cocoa-700/15 pb-28">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-center sm:grid-cols-3 sm:text-left">
        <div>
          <p className="font-display text-lg font-semibold tracking-wide">NAM TOFU WANCHAI</p>
          <p className="mt-1 text-sm font-bold opacity-90">Wua Lai Road Soi 2 (สาขาถนนวัวลาย ซอย 2)</p>
          <p className="mt-1 text-base opacity-80">15/4 Soi 2, Walai Road<br />Tambol Haiya, Amphoe Muang<br />Chiang Mai, Thailand</p>
        </div>
        <div>
          <p className="font-display text-lg font-semibold tracking-wide">OUR PROMISE</p>
          <ul className="mt-2 grid gap-1 text-base opacity-80">
            <li>· Simple ingredients</li>
            <li>· Made fresh daily</li>
            <li>· Warm. Gentle. Nourishing.</li>
          </ul>
        </div>
        <div>
          <p className="font-display text-lg font-semibold tracking-wide">VISIT US</p>
          <p className="mt-2 text-base opacity-80">Every day<br />7:00 AM – 2:00 PM</p>
          <Link to="/login" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-cocoa-600 underline dark:text-cream-300">
            Staff & admin login <ArrowRight size={14} />
          </Link>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-cocoa-700/10 px-4 pt-5 text-sm opacity-70 sm:flex-row">
        <span className="inline-flex items-center gap-2"><Sparkles size={14} /> เริ่มต้นเช้าวันใหม่ ด้วยสิ่งดี ๆ <Sparkles size={14} /></span>
        <span className="tracking-widest">THANK YOU · ขอบคุณ</span>
      </div>
    </footer>
  );
}

/* ---------- guided tour overlay ---------- */
export function TourOverlay() {
  const { open, idx, steps, next, prev, close } = useTour();
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = steps[idx];

  useEffect(() => {
    if (!open || !step) return;
    const update = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => setRect(el.getBoundingClientRect()), 350);
      } else setRect(null);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [open, idx, step]);

  if (!open || !step) return null;
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-label="Guided tour">
      <div className="absolute inset-0 bg-black/55" onClick={close} />
      {rect && (
        <div
          className="absolute rounded-3xl border-4 border-amber-300 transition-all"
          style={{ top: rect.top - 8, left: rect.left - 8, width: rect.width + 16, height: rect.height + 16, boxShadow: '0 0 0 4px rgba(252,211,77,0.6), 0 0 40px rgba(252,211,77,0.4)' }}
        />
      )}
      <div className="absolute inset-x-3 bottom-3 mx-auto max-w-md rounded-3xl bg-cream-50 p-5 shadow-2xl dark:bg-night-900 sm:bottom-6">
        <p className="text-sm font-bold uppercase tracking-widest text-cocoa-600 dark:text-cream-300">Guided tour · {idx + 1} of {steps.length}</p>
        <h3 className="mt-1 font-display text-2xl font-semibold">{step.title}</h3>
        <p className="mt-1 text-lg opacity-85">{step.body}</p>
        <div className="mt-4 flex gap-2">
          <button onClick={prev} disabled={idx === 0} className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-1 rounded-2xl border border-cocoa-700/25 font-semibold disabled:opacity-40">
            <ChevronLeft size={18} /> Back
          </button>
          <button onClick={close} className="inline-flex min-h-[52px] items-center justify-center rounded-2xl px-4 font-semibold opacity-70">Skip</button>
          <button onClick={next} className="inline-flex min-h-[52px] flex-[2] items-center justify-center gap-1 rounded-2xl bg-cocoa-700 font-semibold text-cream-50">
            {idx === steps.length - 1 ? 'Finish' : 'Next'} <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
