/* Shared types, cached API client and helpers for Nam Tofu Wanchai */

export interface MenuItem {
  id: number;
  name: string;
  thai_name?: string | null;
  category: string;
  description?: string | null;
  short_tag?: string | null;
  price: number | string;
  image_url?: string | null;
  is_available: boolean;
  is_best_seller: boolean;
  sort_order: number;
  serves_hot: boolean;
  serves_iced: boolean;
  stock_qty: number;
  low_stock_threshold: number;
  unit?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Topping {
  id: number;
  name: string;
  thai_name?: string | null;
  price: number | string;
  image_url?: string | null;
  is_available: boolean;
  stock_qty: number;
  low_stock_threshold: number;
  unit?: string | null;
  expiry_date?: string | null;
  created_at?: string;
}

export interface ToppingPick { id: number; name: string; price: number; qty: number }

export interface OrderLine {
  menu_item_id: number;
  name: string;
  temp: string;
  size: string;
  sweetness: string;
  toppings: ToppingPick[];
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: number;
  order_code: string;
  customer_name: string | null;
  items: OrderLine[];
  subtotal: number | string;
  total: number | string;
  status: string;
  payment_method: string | null;
  payment_status: string | null;
  pickup_time: string | null;
  notes: string | null;
  created_at: string;
  updated_at?: string;
}

export interface InventoryLog {
  id: number;
  item_type: string;
  item_id: number;
  item_name: string;
  change_qty: number;
  new_qty: number;
  reason: string | null;
  actor: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  entity_type: string;
  entity_id: string;
  action: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  actor: string | null;
  actor_role: string | null;
  undone: boolean;
  created_at: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string | null;
  address: string | null;
  hours_text: string | null;
  phone: string | null;
  announcement_html: string | null;
  pickup_note: string | null;
  is_open: boolean;
  updated_at?: string;
}

export interface AppUser { id: number; username: string; display_name: string; role: string }

export interface Insights {
  lowStockMenu: MenuItem[];
  lowStockToppings: Topping[];
  expiring: (Topping & { daysLeft: number })[];
  hourly: { hour: number; count: number }[];
  peakHour: number;
  totalOrders: number;
  revenue: number;
  avgDaily: number;
  suggestedBatches: { soyLiters: number; puddingTrays: number; patongkoSets: number; gingerLiters: number };
  topItems: { name: string; qty: number }[];
  topToppings: { name: string; qty: number }[];
  forecast?: { date: string; weekday: string; expected: number; weekend: boolean }[];
  reorderDraft?: { type: string; id: number; name: string; orderQty: number }[];
  generatedAt: string;
}

/* ---------- formatting ---------- */
export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const thb = (v: unknown): string => '฿' + num(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
export const fmtTime = (iso?: string | null): string => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
};
export const fmtHour = (h: number): string => {
  const suffix = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${suffix}`;
};

export const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="100%" height="100%" fill="#F3EAD8"/><circle cx="320" cy="230" r="110" fill="#E4D3B4"/><ellipse cx="320" cy="215" rx="80" ry="34" fill="#FBF7EF"/><text x="320" y="380" font-family="Georgia" font-size="30" fill="#8A5A36" text-anchor="middle">Nam Tofu</text></svg>');

export function imgSrc(url?: string | null): string {
  return url && url.trim() ? url : PLACEHOLDER_IMG;
}

/* ---------- aggressive local cache ---------- */
export const TTL_MENU = 1000 * 60 * 10;
export const TTL_SETTINGS = 1000 * 60 * 15;

export function getCached<T>(key: string, ttl: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; data: T };
    if (Date.now() - parsed.at > ttl) return null;
    return parsed.data;
  } catch { return null; }
}
export function setCached(key: string, data: unknown): void {
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch { /* ignore */ }
}
export async function fetchCached<T>(key: string, ttl: number, fetcher: () => Promise<T>): Promise<T> {
  const hit = getCached<T>(key, ttl);
  if (hit !== null) return hit;
  const fresh = await fetcher();
  setCached(key, fresh);
  return fresh;
}
export function bustCache(prefix: string): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

/* ---------- fetch wrapper ---------- */
async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const d = data as { error?: string; message?: string } | null;
    const msg = (d && (d.error || d.message)) || `Request failed (${res.status})`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return data as T;
}

/* ---------- API client ---------- */
export const api = {
  menuList: () => apiFetch<MenuItem[]>('/api/menu'),
  menuCreate: (body: Record<string, unknown>) => apiFetch<MenuItem>('/api/menu', { method: 'POST', body: JSON.stringify(body) }),
  menuUpdate: (body: Record<string, unknown>) => apiFetch<MenuItem>('/api/menu', { method: 'PUT', body: JSON.stringify(body) }),
  menuDelete: (id: number) => apiFetch<{ ok: boolean }>('/api/menu', { method: 'DELETE', body: JSON.stringify({ id }) }),
  toppingsList: () => apiFetch<Topping[]>('/api/toppings'),
  toppingCreate: (body: Record<string, unknown>) => apiFetch<Topping>('/api/toppings', { method: 'POST', body: JSON.stringify(body) }),
  toppingUpdate: (body: Record<string, unknown>) => apiFetch<Topping>('/api/toppings', { method: 'PUT', body: JSON.stringify(body) }),
  ordersList: (qs = '') => apiFetch<Order[]>(`/api/orders${qs}`),
  orderCreate: (body: Record<string, unknown>) => apiFetch<Order>('/api/orders', { method: 'POST', body: JSON.stringify(body) }),
  orderUpdate: (body: Record<string, unknown>) => apiFetch<Order>('/api/orders', { method: 'PUT', body: JSON.stringify(body) }),
  inventoryLogs: (qs = '') => apiFetch<InventoryLog[]>(`/api/inventory${qs}`),
  inventoryAdjust: (body: Record<string, unknown>) => apiFetch<{ log: InventoryLog; new_qty: number }>('/api/inventory', { method: 'POST', body: JSON.stringify(body) }),
  auditList: (qs = '') => apiFetch<AuditEntry[]>(`/api/audit${qs}`),
  auditCreate: (body: Record<string, unknown>) => apiFetch<AuditEntry>('/api/audit', { method: 'POST', body: JSON.stringify(body) }),
  auditUndo: (id: number) => apiFetch<AuditEntry>('/api/audit', { method: 'PUT', body: JSON.stringify({ id, revert: true }) }),
  settingsGet: () => apiFetch<StoreSettings>('/api/settings'),
  settingsUpdate: (body: Record<string, unknown>) => apiFetch<StoreSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  login: (username: string, password: string) => apiFetch<AppUser>('/api/auth', { method: 'POST', body: JSON.stringify({ username, password }) }),
  insightsGet: () => apiFetch<Insights>('/api/insights'),
  uploadPhoto: (body: { fileName: string; fileBase64: string; contentType: string }) =>
    apiFetch<{ url: string; path: string }>('/api/upload', { method: 'POST', body: JSON.stringify(body) }),
};

/* ---------- quick-order memory (device) ---------- */
export interface Usual {
  itemId: number;
  itemName: string;
  temp: 'hot' | 'iced';
  size: 'S' | 'M' | 'L';
  sweetness: string;
  toppingIds: number[];
  at: number;
}
export function getUsual(): Usual | null {
  try {
    const raw = localStorage.getItem('ntw_usual');
    return raw ? (JSON.parse(raw) as Usual) : null;
  } catch { return null; }
}
export function saveUsual(u: Usual): void {
  try { localStorage.setItem('ntw_usual', JSON.stringify(u)); } catch { /* ignore */ }
}
export interface LastOrder { code: string; itemName: string; total: number; at: number }
export function getLastOrder(): LastOrder | null {
  try {
    const raw = localStorage.getItem('ntw_last');
    return raw ? (JSON.parse(raw) as LastOrder) : null;
  } catch { return null; }
}
export function saveLastOrder(o: LastOrder): void {
  try { localStorage.setItem('ntw_last', JSON.stringify(o)); } catch { /* ignore */ }
}
export function getMyOrders(): string[] {
  try {
    const raw = localStorage.getItem('ntw_myorders');
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch { return []; }
}
export function addMyOrder(code: string): void {
  try {
    const list = getMyOrders().filter((c) => c !== code);
    list.unshift(code);
    localStorage.setItem('ntw_myorders', JSON.stringify(list.slice(0, 12)));
  } catch { /* ignore */ }
}

/* ---------- loyalty stamps (device): 8 stamps = free topping ---------- */
export const STAMPS_GOAL = 8;
export function getStamps(): number {
  try { return Math.max(0, Number(localStorage.getItem('ntw_stamps') || 0)); } catch { return 0; }
}
export function addStamp(): number {
  try {
    const n = getStamps() + 1;
    localStorage.setItem('ntw_stamps', String(n));
    return n;
  } catch { return 0; }
}
export function redeemStamps(): void {
  try { localStorage.setItem('ntw_stamps', '0'); } catch { /* ignore */ }
}
export function hasFreeTopping(): boolean {
  return getStamps() >= STAMPS_GOAL;
}

/* ---------- favorites (local) ---------- */
export function getFavIds(): number[] {
  try {
    const raw = localStorage.getItem('ntw_favs');
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((n): n is number => typeof n === 'number') : [];
  } catch { return []; }
}
export function toggleFav(id: number): number[] {
  const cur = getFavIds();
  const next = cur.includes(id) ? cur.filter((n) => n !== id) : [...cur, id];
  try { localStorage.setItem('ntw_favs', JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

/* ---------- recent searches (local, last 3) ---------- */
export function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem('ntw_searches');
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((s): s is string => typeof s === 'string').slice(0, 3) : [];
  } catch { return []; }
}
export function addRecentSearch(q: string): string[] {
  const clean = q.trim().slice(0, 40);
  if (!clean) return getRecentSearches();
  const next = [clean, ...getRecentSearches().filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 3);
  try { localStorage.setItem('ntw_searches', JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

/* ---------- admin-editable local overrides: hero / map / socials ---------- */
export function getHeroOverride(): string | null {
  try { return localStorage.getItem('ntw_hero') || null; } catch { return null; }
}
export function setHeroOverride(url: string | null): void {
  try {
    if (url) localStorage.setItem('ntw_hero', url);
    else localStorage.removeItem('ntw_hero');
  } catch { /* ignore */ }
}
export interface MapCoords { lat: string; lng: string }
export function getMapCoords(): MapCoords | null {
  try {
    const raw = localStorage.getItem('ntw_coords');
    if (!raw) return null;
    const p = JSON.parse(raw) as MapCoords;
    return p.lat && p.lng ? p : null;
  } catch { return null; }
}
export function setMapCoords(c: MapCoords): void {
  try { localStorage.setItem('ntw_coords', JSON.stringify(c)); } catch { /* ignore */ }
}
export interface SocialLinks { facebook: string; line: string; instagram: string; tiktok: string }
export function getSocials(): SocialLinks {
  try {
    const raw = localStorage.getItem('ntw_socials');
    if (raw) return { facebook: '', line: '', instagram: '', tiktok: '', ...(JSON.parse(raw) as Partial<SocialLinks>) };
  } catch { /* ignore */ }
  return { facebook: '', line: '', instagram: '', tiktok: '' };
}
export function setSocials(s: SocialLinks): void {
  try { localStorage.setItem('ntw_socials', JSON.stringify(s)); } catch { /* ignore */ }
}
