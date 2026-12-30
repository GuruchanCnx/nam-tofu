import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ClipboardList, History, Info, LayoutDashboard, LogOut, Package, Receipt,
  Settings as SettingsIcon, Sparkles, Store, UtensilsCrossed,
} from 'lucide-react';
import { useAuth, useTour } from '../state';
import { LinesSkeleton } from '../components/menu';
import { LogoMark } from '../components/chrome';
import {
  AuditPanel, DashboardPanel, InsightsPanel, InventoryPanel, MenuPanel, OrdersPanel, POSPanel, SettingsPanel,
} from './panels';

const TABS = [
  { key: 'dashboard', label: 'Home', icon: LayoutDashboard, roles: ['admin', 'staff'] },
  { key: 'pos', label: 'POS', icon: Receipt, roles: ['admin', 'staff'] },
  { key: 'orders', label: 'Orders', icon: ClipboardList, roles: ['admin', 'staff'] },
  { key: 'menu', label: 'Menu', icon: UtensilsCrossed, roles: ['admin', 'staff'] },
  { key: 'inventory', label: 'Stock', icon: Package, roles: ['admin', 'staff'] },
  { key: 'insights', label: 'Assistants', icon: Sparkles, roles: ['admin', 'staff'] },
  { key: 'audit', label: 'History', icon: History, roles: ['admin'] },
  { key: 'settings', label: 'Settings', icon: SettingsIcon, roles: ['admin'] },
] as const;
type TabKey = (typeof TABS)[number]['key'];

export default function AdminApp() {
  const { user, logout, isAdmin } = useAuth();
  const { start } = useTour();
  const [tab, setTab] = useState<TabKey>('dashboard');
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    const bump = () => setRefreshSignal((s) => s + 1);
    window.addEventListener('ntw:refresh', bump);
    return () => window.removeEventListener('ntw:refresh', bump);
  }, []);

  if (!user) return <Navigate to="/login" replace />;
  const allowed = TABS.filter((t) => (t.roles as readonly string[]).includes(user.role));
  const active = allowed.find((t) => t.key === tab) || allowed[0];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-cocoa-700/10 bg-cream-100/95 backdrop-blur dark:bg-night-950/95">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <span>
              <span className="block font-display text-lg font-semibold leading-tight">Nam Tofu · Admin</span>
              <span className="block text-xs opacity-70">{user.display_name} · {user.role === 'admin' ? 'Administrator' : 'Staff'}</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => start(tab === 'pos' ? 'pos' : 'admin')} className="hidden min-h-[44px] items-center gap-1.5 rounded-full border border-cocoa-700/20 px-3 text-sm font-semibold sm:inline-flex">
              <Info size={15} /> Tour
            </button>
            <Link to="/" className="hidden min-h-[44px] items-center gap-1.5 rounded-full border border-cocoa-700/20 px-3 text-sm font-semibold sm:inline-flex">
              <Store size={15} /> View store
            </Link>
            <button onClick={logout} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-cocoa-700 px-4 text-sm font-semibold text-cream-50">
              <LogOut size={15} /> Logout
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3" aria-label="Admin sections">
          {allowed.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              data-tour={t.key === 'menu' ? 'admin-menu' : t.key === 'inventory' ? 'admin-inventory' : t.key === 'insights' ? 'admin-insights' : t.key === 'orders' ? 'admin-orders' : t.key === 'audit' ? 'admin-audit' : undefined}
              className={`inline-flex min-h-[52px] shrink-0 items-center gap-2 rounded-2xl px-4 text-base font-bold ${active.key === t.key ? 'bg-cocoa-700 text-cream-50' : 'border border-cocoa-700/20 hover:bg-cocoa-700/10'}`}
            >
              <t.icon size={19} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {active.key === 'dashboard' && <DashboardPanel onGo={(k) => setTab(k as TabKey)} />}
        {active.key === 'pos' && <POSPanel actor={user.username} />}
        {active.key === 'orders' && <OrdersPanel />}
        {active.key === 'menu' && <MenuPanel actor={user.username} role={user.role} refreshSignal={refreshSignal} />}
        {active.key === 'inventory' && <InventoryPanel actor={user.username} refreshSignal={refreshSignal} />}
        {active.key === 'insights' && <InsightsPanel actor={user.username} />}
        {active.key === 'audit' && isAdmin && <AuditPanel />}
        {active.key === 'settings' && isAdmin && <SettingsPanel actor={user.username} />}
      </main>
    </div>
  );
}

export function AdminLoading() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="skeleton h-16 rounded-3xl" />
      <div className="mt-4"><LinesSkeleton /></div>
    </div>
  );
}
