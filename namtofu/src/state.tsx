import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type AppUser } from './lib/store';

/* ================= THEME ================= */
type Theme = 'light' | 'dark';
interface ThemeCtx { theme: Theme; toggle: () => void; set: (t: Theme) => void }
const ThemeContext = createContext<ThemeCtx>({ theme: 'light', toggle: () => {}, set: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    try { return (localStorage.getItem('ntw_theme') as Theme) || 'light'; } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem('ntw_theme', theme); } catch { /* ignore */ }
  }, [theme]);
  return (
    <ThemeContext.Provider value={{ theme, toggle: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')), set: setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
export const useTheme = () => useContext(ThemeContext);

/* ================= AUTH (demo) ================= */
interface AuthCtx {
  user: AppUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AppUser>;
  socialLogin: (displayName: string, provider: string) => AppUser;
  logout: () => void;
  isAdmin: boolean;
  isStaff: boolean;
}
const AuthContext = createContext<AuthCtx>({
  user: null, loading: false,
  login: async () => { throw new Error('not ready'); },
  socialLogin: () => { throw new Error('not ready'); },
  logout: () => {}, isAdmin: false, isStaff: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(() => {
    try {
      const raw = localStorage.getItem('ntw_user');
      return raw ? (JSON.parse(raw) as AppUser) : null;
    } catch { return null; }
  });
  const [loading, setLoading] = useState(false);
  const login = async (username: string, password: string) => {
    setLoading(true);
    try {
      const u = await api.login(username, password);
      setUser(u);
      try { localStorage.setItem('ntw_user', JSON.stringify(u)); } catch { /* ignore */ }
      return u;
    } finally { setLoading(false); }
  };
  const logout = () => {
    setUser(null);
    try { localStorage.removeItem('ntw_user'); } catch { /* ignore */ }
  };
  const socialLogin = (displayName: string, provider: string) => {
    const u: AppUser = { id: 9000, username: `social_${provider}`, display_name: displayName || `Guest (${provider})`, role: 'staff' };
    setUser(u);
    try { localStorage.setItem('ntw_user', JSON.stringify(u)); } catch { /* ignore */ }
    return u;
  };
  return (
    <AuthContext.Provider value={{ user, loading, login, socialLogin, logout, isAdmin: user?.role === 'admin', isStaff: user?.role === 'staff' || user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);

/* ================= GUIDED TOUR ================= */
export type TourArea = 'customer' | 'admin' | 'pos';
export interface TourStep { target: string; title: string; body: string }
export const TOUR_STEPS: Record<TourArea, TourStep[]> = {
  customer: [
    { target: 'hero-order', title: '1 · Start your order', body: 'Tap "Order now" and we walk you through it in about 1 minute. Big buttons, plain words.' },
    { target: 'quick-bar', title: '2 · Quick-order bar', body: '"Your usual", "Best seller" and "Order again" are always here at the bottom for one-tap mornings.' },
    { target: 'menu', title: '3 · Our bowls', body: 'Every bowl shows a photo, price and what it tastes like. Tap any card to order it.' },
    { target: 'pickup', title: '4 · Easy pickup', body: 'One pickup spot only — at the front of our home. Map pin, hours and phone are all on this card.' },
    { target: 'track', title: '5 · Track your bowl', body: 'After you order you get a short code like NT-8K21. Type it in Track to see when it is ready.' },
  ],
  admin: [
    { target: 'admin-menu', title: '1 · Menu editor', body: 'Change names, prices, photos and descriptions with the rich-text editor. Every edit is logged.' },
    { target: 'admin-inventory', title: '2 · Inventory', body: 'See stock at a glance. Low items glow amber. Add or remove stock with a reason.' },
    { target: 'admin-insights', title: '3 · Smart assistants', body: 'Low-stock warnings, busy-morning prep plans and expiry alerts live here.' },
    { target: 'admin-orders', title: '4 · Orders', body: 'New orders appear live. Move them from Pending to Ready with one big button.' },
    { target: 'admin-audit', title: '5 · History & undo', body: 'Made a mistake? Every change can be undone from the audit history.' },
  ],
  pos: [
    { target: 'pos-menu', title: '1 · Big menu buttons', body: 'Tap a dish to add it to the ticket. Perfect for busy mornings at the stall.' },
    { target: 'pos-ticket', title: '2 · The ticket', body: 'Change hot/iced, size and quantity here. Then take payment and print the code.' },
    { target: 'pos-queue', title: '3 · The queue', body: 'Orders waiting to be made. Tap "Next step" as each bowl moves along.' },
  ],
};
interface TourCtx {
  open: boolean; area: TourArea; idx: number; steps: TourStep[];
  start: (area: TourArea) => void; next: () => void; prev: () => void; close: () => void;
}
const TourContext = createContext<TourCtx>({
  open: false, area: 'customer', idx: 0, steps: TOUR_STEPS.customer,
  start: () => {}, next: () => {}, prev: () => {}, close: () => {},
});
export function TourProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [area, setArea] = useState<TourArea>('customer');
  const [idx, setIdx] = useState(0);
  const steps = TOUR_STEPS[area];
  return (
    <TourContext.Provider value={{
      open, area, idx, steps,
      start: (a) => { setArea(a); setIdx(0); setOpen(true); },
      next: () => { if (idx >= steps.length - 1) setOpen(false); else setIdx(idx + 1); },
      prev: () => setIdx(Math.max(0, idx - 1)),
      close: () => setOpen(false),
    }}>
      {children}
    </TourContext.Provider>
  );
}
export const useTour = () => useContext(TourContext);

/* ================= ORDER DRAFT ================= */
export interface Draft {
  itemId: number | null;
  temp: 'hot' | 'iced' | null;
  size: 'S' | 'M' | 'L';
  sweetness: string;
  toppingQty: Record<number, number>;
  qty: number;
  name: string;
  pickup: string;
  notes: string;
  payment: 'cash' | 'promptpay' | 'card';
}
const DEFAULT_DRAFT: Draft = {
  itemId: null, temp: null, size: 'M', sweetness: 'Regular',
  toppingQty: {}, qty: 1, name: '', pickup: 'As soon as possible', notes: '', payment: 'cash',
};
interface OrderCtx { draft: Draft; patch: (p: Partial<Draft>) => void; reset: () => void }
const OrderContext = createContext<OrderCtx>({ draft: DEFAULT_DRAFT, patch: () => {}, reset: () => {} });
export function OrderProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(DEFAULT_DRAFT);
  return (
    <OrderContext.Provider value={{
      draft,
      patch: (p) => setDraft((d) => ({ ...d, ...p })),
      reset: () => setDraft(DEFAULT_DRAFT),
    }}>
      {children}
    </OrderContext.Provider>
  );
}
export const useOrder = () => useContext(OrderContext);

/* ================= LANGUAGE (EN/TH) ================= */
import { t as translate, type Lang } from './lib/i18n';
interface LangCtx { lang: Lang; setLang: (l: Lang) => void; t: (key: string) => string }
const LangContext = createContext<LangCtx>({ lang: 'EN', setLang: () => {}, t: (k) => k });
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try { return (localStorage.getItem('ntw_lang') as Lang) || 'EN'; } catch { return 'EN'; }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem('ntw_lang', l); } catch { /* ignore */ }
    document.documentElement.lang = l === 'TH' ? 'th' : 'en';
  };
  useEffect(() => {
    document.documentElement.lang = lang === 'TH' ? 'th' : 'en';
  }, [lang]);
  return (
    <LangContext.Provider value={{ lang, setLang, t: (k) => translate(lang, k) }}>
      {children}
    </LangContext.Provider>
  );
}
export const useLang = () => useContext(LangContext);
