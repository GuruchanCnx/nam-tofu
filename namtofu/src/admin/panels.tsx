import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold, Camera, Check, ChefHat, ClipboardList, Clock, Eraser, Flame, Heading, History,
  Italic, Lightbulb, List, Minus, Package, Pencil, Plus, Receipt,
  ShoppingBag, Snowflake, Sparkles, Star, Trash2, TrendingUp, Underline, Users, X,
} from 'lucide-react';
import supabase from '../lib/supabase';
import { askNotifyPermission, chime, notify } from '../lib/notify';
import {
  api, fmtHour, fmtTime, getHeroOverride, getMapCoords, getSocials, imgSrc, num, setHeroOverride, setMapCoords, setSocials, thb, PLACEHOLDER_IMG,
  type AuditEntry, type Insights, type InventoryLog, type MenuItem, type Order, type StoreSettings, type Topping,
} from '../lib/store';
import { LinesSkeleton, MenuSkeleton } from '../components/menu';

function refreshAll() { window.dispatchEvent(new Event('ntw:refresh')); }
async function logAudit(e: { entity_type: string; entity_id: string | number; action: string; field_name: string; old_value: unknown; new_value: unknown; actor: string; actor_role: string }) {
  try {
    await api.auditCreate({
      entity_type: e.entity_type, entity_id: String(e.entity_id), action: e.action,
      field_name: e.field_name,
      old_value: e.old_value === null || e.old_value === undefined ? null : String(e.old_value).slice(0, 500),
      new_value: e.new_value === null || e.new_value === undefined ? null : String(e.new_value).slice(0, 500),
      actor: e.actor, actor_role: e.actor_role,
    });
  } catch { /* audit is best-effort */ }
}

/* ================= RICH TEXT EDITOR ================= */
export function RichEditor({ value, onChange, label }: { value: string; onChange: (html: string) => void; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (ref.current && !focused && ref.current.innerHTML !== (value || '')) ref.current.innerHTML = value || '';
  }, [value, focused]);
  const cmd = (c: string, v?: string) => { document.execCommand(c, false, v); ref.current?.focus(); onChange(ref.current?.innerHTML || ''); };
  const tools = [
    { icon: Bold, label: 'Bold', fn: () => cmd('bold') },
    { icon: Italic, label: 'Italic', fn: () => cmd('italic') },
    { icon: Underline, label: 'Underline', fn: () => cmd('underline') },
    { icon: Heading, label: 'Heading', fn: () => cmd('formatBlock', 'h3') },
    { icon: List, label: 'Bullet list', fn: () => cmd('insertUnorderedList') },
    { icon: Eraser, label: 'Clear style', fn: () => cmd('removeFormat') },
  ];
  return (
    <div>
      {label && <p className="mb-1 font-bold">{label}</p>}
      <div className="overflow-hidden rounded-2xl border border-cocoa-700/25">
        <div className="flex gap-1 border-b border-cocoa-700/15 bg-cocoa-700/[0.06] p-1.5">
          {tools.map((t) => (
            <button key={t.label} type="button" title={t.label} aria-label={t.label} onMouseDown={(e) => { e.preventDefault(); t.fn(); }} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-cocoa-700/15">
              <t.icon size={19} />
            </button>
          ))}
        </div>
        <div
          ref={ref} contentEditable onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onInput={() => onChange(ref.current?.innerHTML || '')}
          className="prose-sm min-h-[120px] bg-cream-50 p-3 text-lg outline-none dark:bg-night-900 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
          suppressContentEditableWarning
        />
      </div>
    </div>
  );
}

/* ================= DASHBOARD ================= */
export function DashboardPanel({ onGo }: { onGo: (tab: string) => void }) {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [recent, setRecent] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        const [ins, ord] = await Promise.all([api.insightsGet(), api.ordersList('?limit=6')]);
        setInsights(ins); setRecent(ord);
      } catch { /* show empty */ } finally { setLoading(false); }
    })();
  }, []);
  if (loading) return <MenuSkeleton count={3} />;
  const lowCount = (insights?.lowStockMenu.length || 0) + (insights?.lowStockToppings.length || 0);
  const pending = recent.filter((o) => o.status === 'pending' || o.status === 'preparing').length;
  const stats = [
    { label: "Today's orders", value: String(insights?.totalOrders ?? 0), icon: Receipt, tab: 'orders' },
    { label: 'Revenue (all time)', value: thb(insights?.revenue ?? 0), icon: TrendingUp, tab: 'orders' },
    { label: 'Needs cooking now', value: String(pending), icon: ChefHat, tab: 'pos' },
    { label: 'Low stock alerts', value: String(lowCount), icon: Package, tab: 'inventory' },
  ];
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-display text-3xl font-semibold">Good morning ☀️</h2>
        <p className="text-lg opacity-75">Peak rush is usually around <strong>{fmtHour(insights?.peakHour ?? 8)}</strong> — the assistants have a prep plan ready.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <button key={s.label} onClick={() => onGo(s.tab)} className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 text-left transition hover:shadow-md dark:bg-night-900">
            <s.icon size={26} className="text-cocoa-600 dark:text-cream-300" />
            <p className="mt-2 font-display text-3xl font-bold">{s.value}</p>
            <p className="font-semibold opacity-70">{s.label}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-xl font-bold"><Clock size={20} /> Latest orders</h3>
          <div className="mt-3 grid gap-2">
            {recent.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-2xl bg-cocoa-700/[0.06] px-4 py-3">
                <span><strong className="font-mono">{o.order_code}</strong> · {o.items[0]?.name} {o.items.length > 1 && `+${o.items.length - 1} more`}</span>
                <span className="rounded-full bg-cocoa-700/10 px-3 py-1 text-sm font-bold capitalize">{o.status}</span>
              </div>
            ))}
            {recent.length === 0 && <p className="opacity-70">No orders yet today.</p>}
          </div>
        </div>
        <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-xl font-bold"><Sparkles size={20} /> Assistant says</h3>
          <ul className="mt-3 grid gap-2 text-lg">
            <li className="rounded-2xl bg-amber-500/10 p-3">🔔 {lowCount === 0 ? 'All stock looks healthy. Nice work!' : `${lowCount} item${lowCount > 1 ? 's are' : ' is'} running low — see Stock tab.`}</li>
            <li className="rounded-2xl bg-cocoa-700/[0.06] p-3">🍳 Prep <strong>{insights?.suggestedBatches.soyLiters}L soy milk</strong> + <strong>{insights?.suggestedBatches.patongkoSets} patongko sets</strong> before {fmtHour(insights?.peakHour ?? 8)}.</li>
            {(insights?.expiring.length || 0) > 0 && <li className="rounded-2xl bg-red-500/10 p-3">⏰ Use <strong>{insights?.expiring[0].name}</strong> first — {insights?.expiring[0].daysLeft} day(s) left.</li>}
          </ul>
          <button onClick={() => onGo('insights')} className="mt-3 min-h-[52px] w-full rounded-2xl bg-cocoa-700 font-bold text-cream-50">Open assistants</button>
        </div>
      </div>
    </div>
  );
}

/* ================= PHOTO UPLOADER ================= */
export function PhotoUploader({ onDone }: { onDone: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) { setMsg('Photo is too big (max 4 MB).'); return; }
    setBusy(true);
    setMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1]);
        r.onerror = reject;
        r.readAsDataURL(f);
      });
      const { url } = await api.uploadPhoto({ fileName: f.name, fileBase64: base64, contentType: f.type || 'image/jpeg' });
      onDone(url);
      setMsg('Photo uploaded!');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Upload failed');
    } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-cocoa-700/[0.06] p-3">
      <label className="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cocoa-700/40 font-bold">
        <Camera size={19} /> {busy ? 'Uploading…' : 'Take / upload photo'}
        <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {msg && <span className="text-sm font-semibold opacity-80">{msg}</span>}
    </div>
  );
}

/* ================= MENU MANAGER ================= */
type Editable = Record<string, unknown> & { id?: number };
export function MenuPanel({ actor, role, refreshSignal }: { actor: string; role: string; refreshSignal: number }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tops, setTops] = useState<Topping[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ type: 'menu' | 'topping'; data: Editable } | null>(null);
  const [saving, setSaving] = useState(false);
  const isAdmin = role === 'admin';

  const load = useCallback(async () => {
    try {
      const [m, t] = await Promise.all([api.menuList(), api.toppingsList()]);
      setMenu(m); setTops(t);
    } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load, refreshSignal]);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.type === 'menu') {
        const orig = menu.find((m) => m.id === editing.data.id);
        const saved = editing.data.id ? await api.menuUpdate(editing.data) : await api.menuCreate(editing.data);
        if (orig) {
          for (const k of ['name', 'price', 'short_tag', 'description', 'is_available', 'is_best_seller', 'stock_qty', 'image_url', 'serves_hot', 'serves_iced', 'category'] as const) {
            const before = String(orig[k] ?? '');
            const after = String((saved as unknown as Record<string, unknown>)[k] ?? '');
            if (before !== after) await logAudit({ entity_type: 'menu', entity_id: saved.id, action: 'update', field_name: k, old_value: before, new_value: after, actor, actor_role: role });
          }
        } else {
          await logAudit({ entity_type: 'menu', entity_id: saved.id, action: 'create', field_name: 'name', old_value: '', new_value: saved.name, actor, actor_role: role });
        }
      } else {
        const orig = tops.find((t) => t.id === editing.data.id);
        const saved = editing.data.id ? await api.toppingUpdate(editing.data) : await api.toppingCreate(editing.data);
        if (orig) {
          for (const k of ['name', 'price', 'is_available', 'stock_qty', 'image_url'] as const) {
            const before = String(orig[k] ?? '');
            const after = String((saved as unknown as Record<string, unknown>)[k] ?? '');
            if (before !== after) await logAudit({ entity_type: 'topping', entity_id: saved.id, action: 'update', field_name: k, old_value: before, new_value: after, actor, actor_role: role });
          }
        }
      }
      setEditing(null);
      await load();
      refreshAll();
    } catch (e) { alert(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSaving(false); }
  };

  const remove = async (id: number, name: string) => {
    if (!isAdmin) return;
    if (!confirm(`Delete "${name}"? It stays in history.`)) return;
    try {
      await api.menuDelete(id);
      await logAudit({ entity_type: 'menu', entity_id: id, action: 'delete', field_name: 'name', old_value: name, new_value: '', actor, actor_role: role });
      await load();
      refreshAll();
    } catch (e) { alert(e instanceof Error ? e.message : 'Delete failed'); }
  };

  if (loading) return <MenuSkeleton count={4} />;
  const F = 'min-h-[52px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-lg outline-none focus:border-cocoa-700';
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h2 className="font-display text-3xl font-semibold">Menu editor</h2>
          <p className="text-lg opacity-75">Tap the pencil to edit. Every change is saved to history with undo.</p>
        </div>
        {isAdmin && (
          <button onClick={() => setEditing({ type: 'menu', data: { name: '', category: 'bowls', price: 40, stock_qty: 20, low_stock_threshold: 5, is_available: true, is_best_seller: false, serves_hot: true, serves_iced: true, sort_order: 99, unit: 'bowls', image_url: '', short_tag: '', description: '' } })} className="ml-auto inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-cocoa-700 px-5 font-bold text-cream-50">
            <Plus size={18} /> New dish
          </button>
        )}
      </div>
      <div className="grid gap-3">
        {menu.map((m) => (
          <div key={m.id} className="flex items-center gap-3 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-3 dark:bg-night-900">
            <img src={imgSrc(m.image_url)} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold">{m.is_best_seller && <Star size={15} className="mr-1 inline text-amber-500" />}{m.name} <span className="font-normal opacity-60">· {thb(m.price)} · stock {m.stock_qty}</span></p>
              <p className="truncate opacity-70">{m.short_tag || m.category} {!m.is_available && <strong className="text-red-600">· HIDDEN</strong>}</p>
            </div>
            <button onClick={() => setEditing({ type: 'menu', data: { ...m } })} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cocoa-700/25" aria-label={`Edit ${m.name}`}><Pencil size={19} /></button>
            {isAdmin && <button onClick={() => remove(m.id, m.name)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-400/40 text-red-600" aria-label={`Delete ${m.name}`}><Trash2 size={19} /></button>}
          </div>
        ))}
      </div>
      <h3 className="mt-2 font-display text-2xl font-semibold">Toppings</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {tops.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-3 dark:bg-night-900">
            <img src={imgSrc(t.image_url)} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{t.name} <span className="font-normal opacity-60">· +{thb(t.price)} · {t.stock_qty} left</span></p>
              <p className="text-sm opacity-70">{t.is_available ? 'Showing' : 'Hidden'} {t.expiry_date && `· use by ${fmtTime(t.expiry_date)}`}</p>
            </div>
            <button onClick={() => setEditing({ type: 'topping', data: { ...t } })} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cocoa-700/25" aria-label={`Edit ${t.name}`}><Pencil size={19} /></button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-label="Edit item">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-cream-100 p-5 dark:bg-night-900 sm:rounded-[28px] sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold">{editing.data.id ? 'Edit' : 'New'} {editing.type === 'menu' ? 'dish' : 'topping'}</h3>
              <button onClick={() => setEditing(null)} className="flex h-11 w-11 items-center justify-center rounded-full border border-cocoa-700/25" aria-label="Close"><X size={20} /></button>
            </div>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 font-bold">Name<input className={F} value={String(editing.data.name || '')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, name: e.target.value } })} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-bold">Price (฿)<input type="number" min={0} className={F} value={Number(editing.data.price || 0)} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, price: Number(e.target.value) } })} /></label>
                <label className="grid gap-1 font-bold">Stock<input type="number" min={0} className={F} value={Number(editing.data.stock_qty || 0)} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, stock_qty: Number(e.target.value) } })} /></label>
              </div>
              {editing.type === 'menu' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid gap-1 font-bold">Thai name<input className={F} value={String(editing.data.thai_name || '')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, thai_name: e.target.value } })} /></label>
                    <label className="grid gap-1 font-bold">Short tag<input className={F} value={String(editing.data.short_tag || '')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, short_tag: e.target.value } })} /></label>
                  </div>
                  <label className="grid gap-1 font-bold">Category
                    <select className={F} value={String(editing.data.category || 'bowls')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, category: e.target.value } })}>
                      <option value="bowls">Warm bowls</option><option value="drinks">Soy milk</option><option value="sides">Sides & sets</option>
                    </select>
                  </label>
                  <label className="grid gap-1 font-bold">Photo URL<input className={F} value={String(editing.data.image_url || '')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, image_url: e.target.value } })} placeholder="/images/....jpg" /></label>
                  <PhotoUploader onDone={(url) => setEditing({ ...editing, data: { ...editing.data, image_url: url } })} />
                  {String(editing.data.image_url || '') && <img src={String(editing.data.image_url)} alt="preview" className="h-32 w-full rounded-2xl object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />}
                  <RichEditor label="Description (rich text)" value={String(editing.data.description || '')} onChange={(html) => setEditing({ ...editing, data: { ...editing.data, description: html } })} />
                  <div className="grid grid-cols-2 gap-2">
                    {[['is_available', 'Visible in shop'], ['is_best_seller', '★ Best seller'], ['serves_hot', 'Hot option'], ['serves_iced', 'Iced option']].map(([k, label]) => (
                      <button key={k} type="button" onClick={() => setEditing({ ...editing, data: { ...editing.data, [k]: !editing.data[k] } })} className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border font-bold ${editing.data[k] ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/25 opacity-60'}`}>
                        {editing.data[k] ? <Check size={18} /> : <X size={18} />} {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {editing.type === 'topping' && (
                <>
                  <label className="grid gap-1 font-bold">Photo URL<input className={F} value={String(editing.data.image_url || '')} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, image_url: e.target.value } })} /></label>
                  <PhotoUploader onDone={(url) => setEditing({ ...editing, data: { ...editing.data, image_url: url } })} />
                  <label className="grid gap-1 font-bold">Use-by date<input type="date" className={F} value={editing.data.expiry_date ? String(editing.data.expiry_date).slice(0, 10) : ''} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, expiry_date: e.target.value ? new Date(e.target.value).toISOString() : null } })} /></label>
                  <button type="button" onClick={() => setEditing({ ...editing, data: { ...editing.data, is_available: !editing.data.is_available } })} className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border font-bold ${editing.data.is_available ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/25 opacity-60'}`}>
                    {editing.data.is_available ? 'Visible in shop' : 'Hidden from shop'}
                  </button>
                </>
              )}
              <button onClick={save} disabled={saving} className="mt-1 flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-cocoa-700 text-xl font-bold text-cream-50 disabled:opacity-50">
                <Check size={20} /> {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= INVENTORY ================= */
const REASONS = ['Restock delivery', 'Morning prep used', 'Sold at stall', 'Spoiled / waste', 'Stock count fix'];
export function InventoryPanel({ actor, refreshSignal }: { actor: string; refreshSignal: number }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tops, setTops] = useState<Topping[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, t, l] = await Promise.all([api.menuList(), api.toppingsList(), api.inventoryLogs('?limit=30')]);
      setMenu(m); setTops(t); setLogs(l);
    } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load, refreshSignal]);

  const adjust = async (type: 'menu' | 'topping', id: number, delta: number) => {
    setBusy(`${type}-${id}`);
    try {
      await api.inventoryAdjust({ item_type: type, item_id: id, change_qty: delta, reason, actor });
      await load();
      refreshAll();
    } catch (e) { alert(e instanceof Error ? e.message : 'Update failed'); }
    finally { setBusy(null); }
  };

  if (loading) return <MenuSkeleton count={3} />;
  const rows = [
    ...menu.map((m) => ({ type: 'menu' as const, id: m.id, name: m.name, stock: num(m.stock_qty), threshold: num(m.low_stock_threshold), unit: m.unit || 'pcs', img: m.image_url })),
    ...tops.map((t) => ({ type: 'topping' as const, id: t.id, name: `${t.name} (topping)`, stock: num(t.stock_qty), threshold: num(t.low_stock_threshold), unit: t.unit || 'pcs', img: t.image_url })),
  ];
  const lowRows = rows.filter((r) => r.stock <= r.threshold);
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-display text-3xl font-semibold">Stock room</h2>
        <p className="text-lg opacity-75">Pick a reason, then tap + or −. Amber rows need restocking soon.</p>
      </div>
      <label className="grid gap-1 font-bold">Reason for change
        <select value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[56px] w-full rounded-2xl border border-cocoa-700/25 bg-cream-50 px-4 text-lg dark:bg-night-900">
          {REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      {lowRows.length > 0 && (
        <p className="rounded-2xl bg-amber-500/15 p-4 text-lg font-semibold">Low stock: {lowRows.map((r) => `${r.name} (${r.stock})`).join(' · ')}</p>
      )}
      <div className="grid gap-2">
        {rows.map((r) => {
          const low = r.stock <= r.threshold;
          const out = r.stock <= 0;
          return (
            <div key={`${r.type}-${r.id}`} className={`flex items-center gap-3 rounded-3xl border-2 p-3 ${out ? 'border-red-400/60 bg-red-500/[0.06]' : low ? 'border-amber-500/60 bg-amber-500/[0.07]' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}>
              <img src={imgSrc(r.img)} alt="" loading="lazy" className="hidden h-12 w-12 rounded-xl object-cover sm:block" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{r.name}</p>
                <p className="text-sm opacity-70">{r.stock} {r.unit} · warn at {r.threshold}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => adjust(r.type, r.id, -1)} disabled={busy === `${r.type}-${r.id}`} className="flex h-12 w-12 items-center justify-center rounded-full border border-cocoa-700/30" aria-label={`Use one ${r.name}`}><Minus size={19} /></button>
                <span className={`w-12 text-center text-2xl font-bold ${out ? 'text-red-600' : low ? 'text-amber-600' : ''}`}>{r.stock}</span>
                <button onClick={() => adjust(r.type, r.id, 1)} disabled={busy === `${r.type}-${r.id}`} className="flex h-12 w-12 items-center justify-center rounded-full border border-cocoa-700/30" aria-label={`Add one ${r.name}`}><Plus size={19} /></button>
                <button onClick={() => adjust(r.type, r.id, 10)} disabled={busy === `${r.type}-${r.id}`} className="hidden h-12 rounded-full bg-cocoa-700 px-4 font-bold text-cream-50 sm:block">+10</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
        <h3 className="flex items-center gap-2 text-xl font-bold"><History size={20} /> Recent stock moves</h3>
        <div className="mt-3 grid gap-1.5">
          {logs.map((l) => (
            <p key={l.id} className="flex flex-wrap items-center gap-x-2 rounded-xl bg-cocoa-700/[0.05] px-3 py-2">
              <strong className={l.change_qty >= 0 ? 'text-green-700 dark:text-green-300' : 'text-red-600'}>{l.change_qty >= 0 ? `+${l.change_qty}` : l.change_qty}</strong>
              <span className="font-semibold">{l.item_name}</span>
              <span className="opacity-60">→ {l.new_qty} · {l.reason} · {l.actor} · {fmtTime(l.created_at)}</span>
            </p>
          ))}
          {logs.length === 0 && <p className="opacity-70">No stock moves yet.</p>}
        </div>
      </div>
    </div>
  );
}

/* ================= POS ================= */
interface TicketLine { key: string; itemId: number; name: string; temp: 'hot' | 'iced'; qty: number; unit: number }
const NEXT: Record<string, string> = { pending: 'preparing', preparing: 'ready', ready: 'completed' };
export function POSPanel({ actor }: { actor: string }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [queue, setQueue] = useState<Order[]>([]);
  const [ticket, setTicket] = useState<TicketLine[]>([]);
  const [customer, setCustomer] = useState('');
  const [pay, setPay] = useState('cash');
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState<Order | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, o] = await Promise.all([api.menuList(), api.ordersList('?limit=40')]);
      setMenu(m);
      setQueue(o.filter((x) => ['pending', 'preparing', 'ready'].includes(x.status)));
    } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase.channel('pos-live').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load()).subscribe();
    } catch { /* optional */ }
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [load]);

  const add = (m: MenuItem) => {
    if (!m.is_available || num(m.stock_qty) <= 0) return;
    const temp = m.serves_hot ? 'hot' : 'iced';
    const key = `${m.id}-${temp}`;
    setTicket((t) => {
      const found = t.find((l) => l.key === key);
      if (found) return t.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + 1) } : l));
      return [...t, { key, itemId: m.id, name: m.name, temp: temp as 'hot' | 'iced', qty: 1, unit: num(m.price) }];
    });
  };
  const total = ticket.reduce((s, l) => s + l.unit * l.qty, 0);

  const complete = async () => {
    if (ticket.length === 0) return;
    try {
      const order = await api.orderCreate({
        customer_name: customer.trim() || 'Walk-in',
        items: ticket.map((l) => ({ menu_item_id: l.itemId, name: l.name, temp: l.temp === 'hot' ? 'Hot' : 'Iced', size: 'M', sweetness: 'Regular', toppings: [], qty: l.qty, unit_price: l.unit, line_total: l.unit * l.qty })),
        subtotal: total, total,
        status: 'completed', payment_method: pay, payment_status: 'paid',
        pickup_time: 'Now', notes: `POS by ${actor}`,
      });
      for (const l of ticket) {
        try { await api.inventoryAdjust({ item_type: 'menu', item_id: l.itemId, change_qty: -l.qty, reason: 'Sold at stall', actor }); } catch { /* ignore */ }
      }
      setDone(order);
      setTicket([]);
      setCustomer('');
      await load();
      refreshAll();
    } catch (e) { alert(e instanceof Error ? e.message : 'Could not complete sale'); }
  };

  const advance = async (o: Order) => {
    const next = NEXT[o.status];
    if (!next) return;
    try { await api.orderUpdate({ id: o.id, status: next }); await load(); }
    catch (e) { alert(e instanceof Error ? e.message : 'Update failed'); }
  };

  if (loading) return <MenuSkeleton count={4} />;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div data-tour="pos-menu">
        <h2 className="font-display text-3xl font-semibold">Tap to sell</h2>
        <p className="text-lg opacity-75">Big buttons for busy mornings.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-3">
          {menu.map((m) => {
            const out = !m.is_available || num(m.stock_qty) <= 0;
            return (
              <button key={m.id} onClick={() => add(m)} disabled={out} className="overflow-hidden rounded-3xl border-2 border-cocoa-700/15 bg-cream-50 text-left transition active:scale-[0.97] disabled:opacity-50 dark:bg-night-900">
                <img src={imgSrc(m.image_url)} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
                <span className="block p-3"><span className="block truncate text-lg font-bold">{m.name}</span>
                  <span className="flex items-center justify-between"><span className="font-bold text-cocoa-600 dark:text-cream-300">{thb(m.price)}</span><span className="text-sm opacity-60">{out ? 'Out' : `${m.stock_qty} left`}</span></span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid content-start gap-4">
        <div data-tour="pos-ticket" className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-xl font-bold"><Receipt size={20} /> Ticket {ticket.length > 0 && `(${ticket.reduce((s, l) => s + l.qty, 0)})`}</h3>
          {ticket.length === 0 && <p className="mt-2 rounded-2xl bg-cocoa-700/[0.06] p-4 text-center opacity-70">Tap dishes on the left to start a ticket.</p>}
          <div className="mt-2 grid gap-2">
            {ticket.map((l) => (
              <div key={l.key} className="rounded-2xl bg-cocoa-700/[0.06] p-3">
                <p className="font-bold">{l.name} <span className="opacity-60">· {thb(l.unit)}</span></p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <button onClick={() => setTicket((t) => t.map((x) => (x.key === l.key ? { ...x, temp: x.temp === 'hot' ? 'iced' : 'hot', key: `${x.itemId}-${x.temp === 'hot' ? 'iced' : 'hot'}` } : x)))} className="flex h-11 items-center gap-1 rounded-full border border-cocoa-700/25 px-3 text-sm font-bold">
                    {l.temp === 'hot' ? <Flame size={15} /> : <Snowflake size={15} />} {l.temp === 'hot' ? 'Hot' : 'Iced'}
                  </button>
                  <span className="ml-auto flex items-center gap-1">
                    <button onClick={() => setTicket((t) => t.map((x) => (x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} className="flex h-11 w-11 items-center justify-center rounded-full border border-cocoa-700/25" aria-label="less"><Minus size={17} /></button>
                    <span className="w-7 text-center text-lg font-bold">{l.qty}</span>
                    <button onClick={() => setTicket((t) => t.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))} className="flex h-11 w-11 items-center justify-center rounded-full bg-cocoa-700 text-cream-50" aria-label="more"><Plus size={17} /></button>
                    <button onClick={() => setTicket((t) => t.filter((x) => x.key !== l.key))} className="flex h-11 w-11 items-center justify-center rounded-full border border-red-400/40 text-red-600" aria-label="Remove"><X size={17} /></button>
                  </span>
                </div>
              </div>
            ))}
          </div>
          {ticket.length > 0 && (
            <>
              <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Customer name (optional)" className="mt-3 min-h-[52px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-lg outline-none" />
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {['cash', 'promptpay', 'card'].map((p) => (
                  <button key={p} onClick={() => setPay(p)} className={`min-h-[48px] rounded-2xl border font-bold capitalize ${pay === p ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/25'}`}>{p === 'promptpay' ? 'QR' : p}</button>
                ))}
              </div>
              <button onClick={complete} className="mt-2 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-cocoa-700 text-xl font-bold text-cream-50">
                <ShoppingBag size={20} /> Take {thb(total)}
              </button>
            </>
          )}
          {done && (
            <p className="mt-2 rounded-2xl bg-green-600/15 p-3 text-center font-bold text-green-800 dark:text-green-200">Paid! Code <span className="font-mono">{done.order_code}</span> · <button className="underline" onClick={() => setDone(null)}>New sale</button></p>
          )}
        </div>
        <div data-tour="pos-queue" className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-xl font-bold"><ClipboardList size={20} /> To make ({queue.length})</h3>
          <div className="mt-2 grid gap-2">
            {queue.slice(0, 8).map((o) => (
              <div key={o.id} className="rounded-2xl bg-cocoa-700/[0.06] p-3">
                <p className="font-bold"><span className="font-mono">{o.order_code}</span> · {o.customer_name} <span className="ml-1 rounded-full bg-cocoa-700/10 px-2 py-0.5 text-xs capitalize">{o.status}</span></p>
                <p className="text-sm opacity-75">{o.items.map((l) => `${l.qty}× ${l.name} (${l.temp})`).join(' · ')}</p>
                {NEXT[o.status] && <button onClick={() => advance(o)} className="mt-1.5 min-h-[48px] w-full rounded-2xl bg-cocoa-700 font-bold text-cream-50">Next step → {NEXT[o.status]}</button>}
              </div>
            ))}
            {queue.length === 0 && <p className="opacity-70">Queue is clear. Enjoy the calm.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= ORDERS ================= */
const FILTERS = ['all', 'pending', 'preparing', 'ready', 'completed', 'cancelled'];
export function OrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try { setOrders(await api.ordersList('?limit=80')); } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    askNotifyPermission();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase.channel('orders-live').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        load();
        if (payload.eventType === 'INSERT') {
          const o = payload.new as Order;
          chime('new');
          notify('New order!', `${o.order_code} — ${o.items?.[0]?.name || 'bowl'} for ${o.customer_name || 'guest'}`);
        }
      }).subscribe();
    } catch { /* optional */ }
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [load]);
  const setStatus = async (o: Order, status: string) => {
    try { await api.orderUpdate({ id: o.id, status }); await load(); }
    catch (e) { alert(e instanceof Error ? e.message : 'Update failed'); }
  };
  if (loading) return <div><LinesSkeleton /></div>;
  const shown = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-display text-3xl font-semibold">Orders</h2>
        <p className="text-lg opacity-75">Live from the shop — new orders pop in automatically.</p>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`min-h-[48px] shrink-0 rounded-full px-5 font-bold capitalize ${filter === f ? 'bg-cocoa-700 text-cream-50' : 'border border-cocoa-700/25'}`}>{f}</button>
        ))}
      </div>
      <div className="grid gap-2">
        {shown.map((o) => (
          <div key={o.id} className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="font-mono text-lg">{o.order_code}</strong>
              <span className="rounded-full bg-cocoa-700/10 px-3 py-1 text-sm font-bold capitalize">{o.status}</span>
              <span className="text-sm opacity-60">{fmtTime(o.created_at)} · {o.customer_name} · {o.pickup_time}</span>
              <strong className="ml-auto text-xl">{thb(o.total)}</strong>
            </div>
            <p className="mt-1 opacity-80">{o.items.map((l) => `${l.qty}× ${l.name} (${l.temp}/${l.size}${l.toppings?.length ? ' +' + l.toppings.map((t) => t.name).join('+') : ''})`).join(' · ')}</p>
            {o.notes && <p className="mt-1 text-sm italic opacity-70">Note: {o.notes}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {NEXT[o.status] && <button onClick={() => setStatus(o, NEXT[o.status])} className="min-h-[52px] flex-1 rounded-2xl bg-cocoa-700 px-4 font-bold text-cream-50 sm:flex-none sm:px-8">Next → {NEXT[o.status]}</button>}
              {!['completed', 'cancelled'].includes(o.status) && <button onClick={() => setStatus(o, 'cancelled')} className="min-h-[52px] rounded-2xl border border-red-400/40 px-6 font-bold text-red-600">Cancel</button>}
              <span className="ml-auto self-center text-sm font-bold opacity-60">{o.payment_method} · {o.payment_status}</span>
            </div>
          </div>
        ))}
        {shown.length === 0 && <p className="rounded-3xl border border-cocoa-700/15 p-8 text-center text-lg">No {filter} orders.</p>}
      </div>
    </div>
  );
}

/* ================= AUDIT ================= */
export function AuditPanel() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try { setEntries(await api.auditList('?limit=80')); } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const undo = async (e: AuditEntry) => {
    if (!confirm(`Undo this change?\n${e.entity_type} #${e.entity_id} · ${e.field_name}\n"${(e.new_value || '').slice(0, 60)}" → back to "${(e.old_value || '').slice(0, 60)}"`)) return;
    try { await api.auditUndo(e.id); await load(); refreshAll(); }
    catch (err) { alert(err instanceof Error ? err.message : 'Undo failed'); }
  };
  if (loading) return <div><LinesSkeleton /></div>;
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-display text-3xl font-semibold">History & undo</h2>
        <p className="text-lg opacity-75">Who changed what — and one tap to undo mistakes.</p>
      </div>
      <div className="grid gap-2">
        {entries.map((e) => (
          <div key={e.id} className={`rounded-3xl border p-4 ${e.undone ? 'border-cocoa-700/10 opacity-60' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-cocoa-700/10 px-3 py-1 text-sm font-bold">{e.entity_type} #{e.entity_id}</span>
              <span className="rounded-full bg-cocoa-700/10 px-3 py-1 text-sm font-bold">{e.action} · {e.field_name || '—'}</span>
              {e.undone && <span className="rounded-full bg-cocoa-700/20 px-3 py-1 text-sm font-bold">undone</span>}
              <span className="text-sm opacity-60">{e.actor} ({e.actor_role}) · {fmtTime(e.created_at)}</span>
              {!e.undone && e.action !== 'delete' && (
                <button onClick={() => undo(e)} className="ml-auto min-h-[48px] rounded-2xl border-2 border-cocoa-700/40 px-5 font-bold">Undo</button>
              )}
            </div>
            {(e.old_value || e.new_value) && (
              <p className="mt-2 break-words rounded-2xl bg-cocoa-700/[0.05] p-3">
                <span className="text-red-700 line-through dark:text-red-300">{e.old_value || '(empty)'}</span>
                <span className="mx-2">→</span>
                <span className="font-semibold text-green-800 dark:text-green-300">{e.new_value || '(empty)'}</span>
              </p>
            )}
          </div>
        ))}
        {entries.length === 0 && <p className="rounded-3xl border border-cocoa-700/15 p-8 text-center text-lg">No changes recorded yet.</p>}
      </div>
    </div>
  );
}

/* ================= INSIGHTS (agentic) ================= */
export function InsightsPanel({ actor }: { actor: string }) {
  const [ins, setIns] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try { setIns(await api.insightsGet()); } catch { /* keep */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const restock = async (type: 'menu' | 'topping', id: number, qty: number) => {
    try { await api.inventoryAdjust({ item_type: type, item_id: id, change_qty: qty, reason: 'Restock delivery', actor }); await load(); refreshAll(); }
    catch (e) { alert(e instanceof Error ? e.message : 'Restock failed'); }
  };
  if (loading || !ins) return <MenuSkeleton count={3} />;
  const maxHour = Math.max(1, ...ins.hourly.map((h) => h.count));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h2 className="font-display text-3xl font-semibold">Smart assistants</h2>
          <p className="text-lg opacity-75">Little helpers that watch stock, mornings and expiry dates. Updated {fmtTime(ins.generatedAt)}.</p>
        </div>
        <button onClick={load} className="ml-auto min-h-[52px] rounded-2xl border border-cocoa-700/25 px-5 font-bold">Refresh</button>
      </div>

      <div className="rounded-3xl border-2 border-amber-500/50 bg-amber-500/[0.07] p-5">
        <h3 className="flex items-center gap-2 text-2xl font-bold"><Package size={22} /> Low-stock-soon assistant</h3>
        {(ins.lowStockMenu.length + ins.lowStockToppings.length) === 0 && <p className="mt-2 text-lg">All good! Nothing is running low right now.</p>}
        <div className="mt-3 grid gap-2">
          {ins.lowStockMenu.map((m) => (
            <div key={`m-${m.id}`} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream-50 p-3 dark:bg-night-900">
              <img src={imgSrc(m.image_url)} alt="" loading="lazy" className="h-11 w-11 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
              <span className="flex-1 font-bold">{m.name} — only {m.stock_qty} left <span className="font-normal opacity-70">(warn at {m.low_stock_threshold})</span></span>
              <button onClick={() => restock('menu', m.id, 20)} className="min-h-[48px] rounded-2xl bg-cocoa-700 px-4 font-bold text-cream-50">+20 restock</button>
            </div>
          ))}
          {ins.lowStockToppings.map((t) => (
            <div key={`t-${t.id}`} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream-50 p-3 dark:bg-night-900">
              <span className="flex-1 font-bold">{t.name} (topping) — only {t.stock_qty} left</span>
              <button onClick={() => restock('topping', t.id, 20)} className="min-h-[48px] rounded-2xl bg-cocoa-700 px-4 font-bold text-cream-50">+20 restock</button>
            </div>
          ))}
        </div>
        <p className="mt-2 flex items-start gap-1.5 opacity-80"><Lightbulb size={18} className="mt-1 shrink-0" /> Tip: restock before {fmtHour(ins.peakHour)} — that is when the line gets long.</p>
      </div>

      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
        <h3 className="flex items-center gap-2 text-2xl font-bold"><ChefHat size={22} /> Busy-morning predictor</h3>
        <p className="mt-1 text-lg opacity-80">Based on {ins.totalOrders} past orders (~{ins.avgDaily}/day). Peak: <strong>{fmtHour(ins.peakHour)}</strong>.</p>
        <div className="mt-4 flex h-36 items-end gap-1.5">
          {ins.hourly.map((h) => (
            <div key={h.hour} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs font-bold">{h.count > 0 ? h.count : ''}</span>
              <div className={`w-full rounded-t-xl ${h.hour === ins.peakHour ? 'bg-cocoa-700' : 'bg-cocoa-700/25'}`} style={{ height: `${Math.max(6, (h.count / maxHour) * 100)}px` }} title={`${fmtHour(h.hour)}: ${h.count} orders`} />
              <span className="text-[11px] font-bold opacity-70">{fmtHour(h.hour).replace(' ', '')}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[
            { label: 'Soy milk', value: `${ins.suggestedBatches.soyLiters} L` },
            { label: 'Pudding trays', value: `${ins.suggestedBatches.puddingTrays}` },
            { label: 'Patongko sets', value: `${ins.suggestedBatches.patongkoSets}` },
            { label: 'Ginger syrup', value: `${ins.suggestedBatches.gingerLiters} L` },
          ].map((b) => (
            <div key={b.label} className="rounded-2xl bg-cocoa-700/[0.07] p-3 text-center">
              <p className="font-display text-2xl font-bold">{b.value}</p><p className="font-semibold opacity-70">{b.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 opacity-80">Suggested batch plan for tomorrow morning — prep 30 minutes before {fmtHour(ins.peakHour)}.</p>
        {(ins.forecast?.length || 0) > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {ins.forecast!.map((f) => (
              <div key={f.date} className={`rounded-2xl p-3 text-center ${f.weekend ? 'bg-cocoa-700 text-cream-50' : 'bg-cocoa-700/[0.07]'}`}>
                <p className="text-sm font-bold opacity-80">{f.weekday} {f.date.slice(5)}</p>
                <p className="font-display text-2xl font-bold">~{f.expected}</p>
                <p className="text-xs font-semibold opacity-70">{f.weekend ? 'busy weekend' : 'bowls'}</p>
              </div>
            ))}
          </div>
        )}
        {(ins.reorderDraft?.length || 0) > 0 && (
          <div className="mt-3 rounded-2xl bg-cocoa-700/[0.06] p-3">
            <p className="font-bold">Auto reorder draft (one tap each):</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ins.reorderDraft!.map((r) => (
                <button key={`${r.type}-${r.id}`} onClick={() => restock(r.type as 'menu' | 'topping', r.id, r.orderQty)} className="rounded-full bg-cocoa-700 px-4 py-2 text-sm font-bold text-cream-50">
                  +{r.orderQty} {r.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-2xl font-bold"><Clock size={22} /> Use-first (expiry watch)</h3>
          {ins.expiring.length === 0 && <p className="mt-2 text-lg">Nothing expiring in the next 4 days.</p>}
          <div className="mt-3 grid gap-2">
            {ins.expiring.map((t) => (
              <div key={t.id} className="rounded-2xl bg-red-500/[0.08] p-3">
                <p className="font-bold">{t.name} — {t.daysLeft <= 0 ? 'use TODAY' : `${t.daysLeft} day(s) left`} <span className="font-normal opacity-70">({t.stock_qty} left)</span></p>
                <p className="opacity-80">Suggestion: {t.daysLeft <= 1 ? 'push as FREE extra today (“waste-saver topping”) or cook half batch tomorrow.' : 'feature it as “topping of the day” + bundle with the best seller to sell through.'}</p>
                {t.daysLeft <= 1 && <p className="mt-1 font-semibold text-green-800 dark:text-green-300">Waste-saver: offer “free {t.name} with any bowl today” — regulars love it and nothing is thrown away.</p>}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 dark:bg-night-900">
          <h3 className="flex items-center gap-2 text-2xl font-bold"><Users size={22} /> Customer habits</h3>
          <p className="mt-2 font-bold">Most loved bowls</p>
          <div className="mt-1 grid gap-1.5">
            {ins.topItems.map((t, i) => (
              <p key={t.name} className="flex items-center gap-2 rounded-xl bg-cocoa-700/[0.06] px-3 py-2"><span className="font-display text-xl font-bold">{i + 1}.</span> <strong>{t.name}</strong> <span className="ml-auto opacity-70">{t.qty} sold</span></p>
            ))}
            {ins.topItems.length === 0 && <p className="opacity-70">No sales data yet.</p>}
          </div>
          <p className="mt-3 font-bold">Favourite toppings</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ins.topToppings.map((t) => <span key={t.name} className="rounded-full bg-cocoa-700/10 px-3 py-1.5 font-semibold">{t.name} ×{t.qty}</span>)}
            {ins.topToppings.length === 0 && <span className="opacity-70">—</span>}
          </div>
          {ins.topItems[0] && ins.topToppings[0] && (
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-green-600/10 p-3"><Sparkles size={18} className="mt-1 shrink-0" /> Idea: bundle <strong>"{ins.topItems[0].name} + {ins.topToppings[0].name}"</strong> as a combo — regulars already love both.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= SETTINGS ================= */
export function SettingsPanel({ actor }: { actor: string }) {
  const [s, setS] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [heroPreview, setHeroPreview] = useState<string | null>(() => getHeroOverride());
  const [socials, setSocialsState] = useState(() => getSocials());
  const [coords, setCoords] = useState(() => getMapCoords() || { lat: '', lng: '' });
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      try { setS(await api.settingsGet()); } catch { /* keep */ } finally { setLoading(false); }
    })();
  }, []);
  const save = async () => {
    if (!s) return;
    setSaving(true);
    try {
      const before = await api.settingsGet();
      const saved = await api.settingsUpdate({ ...s });
      for (const k of ['store_name', 'tagline', 'address', 'hours_text', 'phone', 'announcement_html', 'pickup_note', 'is_open'] as const) {
        const b = String(before[k] ?? '');
        const a = String(saved[k] ?? '');
        if (b !== a) await logAudit({ entity_type: 'setting', entity_id: saved.id, action: 'update', field_name: k, old_value: b, new_value: a, actor, actor_role: 'admin' });
      }
      refreshAll();
      alert('Shop settings saved!');
    } catch (e) { alert(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSaving(false); }
  };
  if (loading || !s) return <div><LinesSkeleton /></div>;
  const F = 'min-h-[56px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-lg outline-none focus:border-cocoa-700';
  return (
    <div className="grid max-w-3xl gap-3">
      <h2 className="font-display text-3xl font-semibold">Shop settings</h2>
      <label className="grid gap-1 font-bold">Shop name<input className={F} value={s.store_name} onChange={(e) => setS({ ...s, store_name: e.target.value })} /></label>
      <label className="grid gap-1 font-bold">Tagline<input className={F} value={s.tagline || ''} onChange={(e) => setS({ ...s, tagline: e.target.value })} /></label>
      <label className="grid gap-1 font-bold">Address<input className={F} value={s.address || ''} onChange={(e) => setS({ ...s, address: e.target.value })} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-bold">Hours<input className={F} value={s.hours_text || ''} onChange={(e) => setS({ ...s, hours_text: e.target.value })} /></label>
        <label className="grid gap-1 font-bold">Phone / PromptPay number<input className={F} value={s.phone || ''} onChange={(e) => setS({ ...s, phone: e.target.value })} placeholder="081-234-5678" /></label>
      </div>
      <label className="grid gap-1 font-bold">Pickup note (shown on pickup card)<input className={F} value={s.pickup_note || ''} onChange={(e) => setS({ ...s, pickup_note: e.target.value })} /></label>
      <RichEditor label="Announcement banner (shows on home page)" value={s.announcement_html || ''} onChange={(html) => setS({ ...s, announcement_html: html })} />
      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
        <h3 className="text-xl font-bold">Hero wall image</h3>
        <p className="text-sm opacity-70">Upload a new landing photo — it replaces the hero image instantly on this device.</p>
        {heroPreview && <img src={heroPreview} alt="Hero preview" className="mt-2 h-36 w-full rounded-2xl object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />}
        <div className="mt-2"><PhotoUploader onDone={(url) => { setHeroPreview(url); setHeroOverride(url); setLocalMsg('Hero image updated!'); }} /></div>
        {heroPreview && (
          <button onClick={() => { setHeroPreview(null); setHeroOverride(null); setLocalMsg('Hero image reset to default.'); }} className="mt-2 min-h-[48px] w-full rounded-2xl border border-cocoa-700/25 font-bold">
            Reset to default photo
          </button>
        )}
      </div>
      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
        <h3 className="text-xl font-bold">Shop map pin</h3>
        <p className="text-sm opacity-70">Fine-tune the Google Maps pin for Wua Lai Road Soi 2. Leave empty to use the address.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-sm font-bold">Latitude<input value={coords.lat} onChange={(e) => setCoords({ ...coords, lat: e.target.value })} placeholder="18.7809" inputMode="decimal" className="min-h-[52px] rounded-2xl border border-cocoa-700/25 bg-transparent px-3 text-base outline-none" /></label>
          <label className="grid gap-1 text-sm font-bold">Longitude<input value={coords.lng} onChange={(e) => setCoords({ ...coords, lng: e.target.value })} placeholder="98.9876" inputMode="decimal" className="min-h-[52px] rounded-2xl border border-cocoa-700/25 bg-transparent px-3 text-base outline-none" /></label>
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={() => { setMapCoords(coords); setLocalMsg('Map pin saved!'); }} className="min-h-[52px] flex-1 rounded-2xl bg-cocoa-700 font-bold text-cream-50">Save pin</button>
          {coords.lat && coords.lng && (
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-[52px] items-center rounded-2xl border border-cocoa-700/25 px-4 font-bold">
              Preview map
            </a>
          )}
        </div>
      </div>
      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
        <h3 className="text-xl font-bold">Social media links</h3>
        <p className="text-sm opacity-70">Shown soon in the footer. Paste full URLs.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(['facebook', 'line', 'instagram', 'tiktok'] as const).map((k) => (
            <label key={k} className="grid gap-1 text-sm font-bold capitalize">{k}
              <input value={socials[k]} onChange={(e) => setSocialsState({ ...socials, [k]: e.target.value })} placeholder={`https://…/${k}`} className="min-h-[52px] rounded-2xl border border-cocoa-700/25 bg-transparent px-3 text-base outline-none" />
            </label>
          ))}
        </div>
        <button onClick={() => { setSocials(socials); setLocalMsg('Social links saved!'); }} className="mt-2 min-h-[52px] w-full rounded-2xl bg-cocoa-700 font-bold text-cream-50">Save social links</button>
      </div>
      {localMsg && <p className="rounded-2xl bg-green-600/15 p-3 text-center font-bold text-green-800 dark:text-green-200">{localMsg}</p>}
      <button onClick={() => setS({ ...s, is_open: !s.is_open })} className={`flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 text-xl font-bold ${s.is_open ? 'border-green-600 bg-green-600/10 text-green-800 dark:text-green-200' : 'border-red-500 bg-red-500/10 text-red-700 dark:text-red-200'}`}>
        {s.is_open ? 'Shop is OPEN — tap to close' : 'Shop is CLOSED — tap to open'}
      </button>
      <button onClick={save} disabled={saving} className="flex min-h-[60px] items-center justify-center rounded-2xl bg-cocoa-700 text-xl font-bold text-cream-50 disabled:opacity-50">
        {saving ? 'Saving...' : 'Save settings'}
      </button>
    </div>
  );
}
