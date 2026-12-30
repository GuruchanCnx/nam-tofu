import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, BadgeCheck, Banknote, Candy, Check, ChevronLeft, ClipboardList, Clock,
  Coffee, CreditCard, CupSoda, Droplets, Flame, MapPin, MessageSquare, Milk, Minus,
  Plus, QrCode, ShoppingBag, Snowflake, Sparkles, Timer, User, Wallet,
} from 'lucide-react';
import { api, addMyOrder, addStamp, getStamps, hasFreeTopping, STAMPS_GOAL, imgSrc, num, saveLastOrder, saveUsual, thb, PLACEHOLDER_IMG, type MenuItem, type Order, type OrderLine, type StoreSettings, type Topping } from '../lib/store';
import { useOrder } from '../state';
import { MenuSkeleton } from './menu';

const SIZES = [
  { key: 'S', label: 'Small', delta: -5, note: 'Light morning', icon: Coffee },
  { key: 'M', label: 'Regular', delta: 0, note: 'Just right', icon: CupSoda },
  { key: 'L', label: 'Large', delta: 15, note: 'Extra hungry', icon: Milk },
] as const;
const SWEETS = [
  { label: 'No sugar', icon: Droplets, note: 'Plain & natural' },
  { label: 'Less sweet', icon: Droplets, note: 'Half sugar' },
  { label: 'Regular', icon: Candy, note: 'Our classic taste' },
  { label: 'Extra sweet', icon: Candy, note: 'For sweet tooths' },
];
const PICKUPS = ['As soon as possible', 'In 15 minutes', 'In 30 minutes', 'Tomorrow 7:30 AM'];
const PAYMENTS = [
  { key: 'cash', label: 'Cash at pickup', note: 'Pay when you arrive', icon: Banknote },
  { key: 'promptpay', label: 'PromptPay QR', note: 'Scan & pay now', icon: QrCode },
  { key: 'card', label: 'Card', note: 'Tap at the counter', icon: CreditCard },
] as const;

const STEP_META = [
  { title: 'Pick your bowl', sub: 'Choose one dish to start' },
  { title: 'Hot or iced?', sub: 'How should we serve it?' },
  { title: 'What size?', sub: 'Small, regular or large' },
  { title: 'How sweet?', sub: 'From no sugar to extra' },
  { title: 'Add toppings?', sub: 'Extras make it fun' },
  { title: 'Check your order', sub: 'Review before you pay' },
  { title: 'Pay & pickup', sub: 'Almost done!' },
];

export function OrderFlow({
  menu, toppings, settings, initialItemId, loading,
}: {
  menu: MenuItem[];
  toppings: Topping[];
  settings: StoreSettings | null;
  initialItemId: number | null;
  loading: boolean;
}) {
  const { draft, patch, reset } = useOrder();
  const [step, setStep] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const nav = useNavigate();

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (initialItemId) {
      const found = menu.find((m) => m.id === initialItemId);
      if (found) {
        patch({ itemId: found.id, temp: found.serves_hot && !found.serves_iced ? 'hot' : found.serves_iced && !found.serves_hot ? 'iced' : draft.temp });
        setStep(1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItemId, menu.length]);

  const item = useMemo(() => menu.find((m) => m.id === draft.itemId) || null, [menu, draft.itemId]);
  const isSide = item?.category === 'sides';
  const tempOptions = useMemo(() => {
    if (!item) return [];
    if (isSide) return [{ v: 'hot' as const, label: 'Eat here', note: 'Hot & crispy now', icon: Flame }, { v: 'iced' as const, label: 'Take home', note: 'Packed to go', icon: ShoppingBag }];
    const opts = [];
    if (item.serves_hot) opts.push({ v: 'hot' as const, label: 'Hot', note: 'Warm & steamy', icon: Flame });
    if (item.serves_iced) opts.push({ v: 'iced' as const, label: 'Iced', note: 'Cool & fresh', icon: Snowflake });
    return opts;
  }, [item, isSide]);

  useEffect(() => {
    if (item && tempOptions.length === 1 && draft.temp !== tempOptions[0].v) patch({ temp: tempOptions[0].v });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const sizeDelta = SIZES.find((s) => s.key === draft.size)?.delta ?? 0;
  const toppingLines = useMemo(
    () => toppings.filter((t) => (draft.toppingQty[t.id] || 0) > 0).map((t) => ({ ...t, qty: draft.toppingQty[t.id] })),
    [toppings, draft.toppingQty]
  );
  const toppingTotal = toppingLines.reduce((s, t) => s + num(t.price) * t.qty, 0);
  const unit = (item ? num(item.price) : 0) + sizeDelta + toppingTotal;
  const total = Math.max(0, unit * draft.qty);
  const soldOut = !item || !item.is_available || num(item.stock_qty) <= 0;

  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, '0');

  const canNext = (): boolean => {
    switch (step) {
      case 0: return !!item && !soldOut;
      case 1: return !!draft.temp;
      default: return true;
    }
  };
  const next = () => { if (canNext()) setStep((s) => Math.min(6, s + 1)); };
  const back = () => setStep((s) => Math.max(initialItemId ? 1 : 0, s - 1));

  const setTopQty = (id: number, qty: number) => {
    const q = Math.max(0, Math.min(3, qty));
    patch({ toppingQty: { ...draft.toppingQty, [id]: q } });
  };

  const placeOrder = async () => {
    if (!item || placing) return;
    setPlacing(true);
    setOrderError(null);
    try {
      const line: OrderLine = {
        menu_item_id: item.id,
        name: item.name,
        temp: draft.temp === 'iced' ? (isSide ? 'Take home' : 'Iced') : isSide ? 'Eat here' : 'Hot',
        size: draft.size,
        sweetness: item.category === 'sides' ? '—' : draft.sweetness,
        toppings: toppingLines.map((t) => ({ id: t.id, name: t.name, price: num(t.price), qty: t.qty })),
        qty: draft.qty,
        unit_price: unit,
        line_total: total,
      };
      const order = await api.orderCreate({
        customer_name: draft.name.trim() || 'Guest',
        items: [line],
        subtotal: total,
        total,
        payment_method: draft.payment,
        payment_status: draft.payment === 'cash' ? 'unpaid' : 'paid',
        pickup_time: draft.pickup,
        notes: draft.notes.trim() || null,
      });
      setPlaced(order);
      saveUsual({ itemId: item.id, itemName: item.name, temp: draft.temp || 'hot', size: draft.size, sweetness: draft.sweetness, toppingIds: toppingLines.map((t) => t.id), at: Date.now() });
      saveLastOrder({ code: order.order_code, itemName: item.name, total, at: Date.now() });
      addMyOrder(order.order_code);
      try { addStamp(); } catch { /* ignore */ }
    } catch (e) {
      setOrderError(e instanceof Error ? e.message : 'Could not place your order. Please try again.');
    } finally { setPlacing(false); }
  };

  const startOver = () => { reset(); setPlaced(null); setStep(0); };

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-8"><MenuSkeleton count={3} /></div>;

  if (placed) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="Order placed">
      <motion.div initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[28px] bg-cream-100 p-6 text-center shadow-2xl dark:bg-night-900 sm:p-8">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-600/15 text-green-700 dark:text-green-300">
          <BadgeCheck size={44} />
        </span>
        <h2 className="mt-4 font-display text-4xl font-semibold">Thank you{draft.name.trim() ? `, ${draft.name.trim()}` : ''}!</h2>
        <p className="mt-2 text-xl opacity-80">Show this code at pickup:</p>
        <p className="mx-auto mt-3 w-fit rounded-3xl border-2 border-dashed border-cocoa-700/40 bg-cream-50 px-8 py-4 font-mono text-4xl font-bold tracking-widest dark:bg-night-900">
          {placed.order_code}
        </p>
        <div className="mx-auto mt-4 grid max-w-md gap-2 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-5 text-left text-lg dark:bg-night-900">
          <p className="flex items-center gap-2"><ClipboardList size={20} /> {placed.items[0]?.qty}× {placed.items[0]?.name} ({placed.items[0]?.temp})</p>
          <p className="flex items-center gap-2"><Wallet size={20} /> Total {thb(placed.total)} · {placed.payment_status === 'paid' ? 'Paid' : 'Pay at pickup'}</p>
          <p className="flex items-center gap-2"><Clock size={20} /> {placed.pickup_time}</p>
          <p className="flex items-center gap-2"><MapPin size={20} /> {settings?.pickup_note || 'Pickup at the front of our home.'}</p>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <button onClick={() => nav(`/track?code=${placed.order_code}`)} className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-cocoa-700 px-4 text-lg font-bold text-cream-50">
            Track order <ArrowRight size={18} />
          </button>
          <button onClick={startOver} className="inline-flex min-h-[56px] items-center justify-center rounded-2xl border-2 border-cocoa-700/30 px-4 text-lg font-bold">Order another</button>
          <Link to="/" className="inline-flex min-h-[56px] items-center justify-center rounded-2xl border-2 border-cocoa-700/30 px-4 text-lg font-bold">Home</Link>
        </div>
      </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6" data-tour="order-steps">
      {/* progress */}
      <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button onClick={back} disabled={step === (initialItemId ? 1 : 0)} className="inline-flex min-h-[48px] items-center gap-1 rounded-2xl border border-cocoa-700/25 px-4 font-bold disabled:opacity-30">
            <ChevronLeft size={18} /> Back
          </button>
          <p className="text-center text-sm font-bold uppercase tracking-widest opacity-70">Step {step + 1} of 7</p>
          <span className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-cocoa-700/10 px-3 font-bold" title="Your 1-minute timer">
            <Timer size={18} /> {mm}:{ss}
          </span>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {STEP_META.map((_, i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-full ${i <= step ? 'bg-cocoa-700' : 'bg-cocoa-700/15'}`} />
          ))}
        </div>
        <h2 className="mt-3 font-display text-3xl font-semibold">{STEP_META[step].title}</h2>
        <p className="mt-1 text-lg opacity-70">{STEP_META[step].sub}</p>
      </div>

      <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="mt-4">
        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {menu.filter((m) => m.is_available).map((m) => (
              <button
                key={m.id}
                onClick={() => { patch({ itemId: m.id, temp: m.serves_hot && !m.serves_iced ? 'hot' : m.serves_iced && !m.serves_hot ? 'iced' : null }); setStep(1); }}
                className={`overflow-hidden rounded-3xl border-2 text-left transition active:scale-[0.98] ${draft.itemId === m.id ? 'border-cocoa-700' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}
              >
                <img src={imgSrc(m.image_url)} alt={m.name} loading="lazy" className="aspect-[16/9] w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
                <span className="flex items-center justify-between gap-2 p-4">
                  <span><span className="block text-xl font-bold">{m.name}</span><span className="block opacity-70">{m.short_tag || m.thai_name || ''}</span></span>
                  <span className="shrink-0 rounded-full bg-cocoa-700/10 px-3 py-1.5 text-lg font-bold">{thb(m.price)}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 1 && item && (
          <div className="grid gap-3 sm:grid-cols-2">
            {tempOptions.map((o) => (
              <button
                key={o.v}
                onClick={() => { patch({ temp: o.v }); setTimeout(() => setStep(2), 150); }}
                className={`flex min-h-[120px] items-center gap-4 rounded-3xl border-2 p-5 text-left transition active:scale-[0.98] ${draft.temp === o.v ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cocoa-700/10"><o.icon size={28} /></span>
                <span><span className="block text-2xl font-bold">{o.label}</span><span className="block text-lg opacity-70">{o.note}</span></span>
                {draft.temp === o.v && <Check size={24} className="ml-auto shrink-0" />}
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-3">
            {SIZES.map((s) => (
              <button
                key={s.key}
                onClick={() => patch({ size: s.key })}
                className={`flex min-h-[88px] items-center gap-4 rounded-3xl border-2 p-4 text-left transition active:scale-[0.99] ${draft.size === s.key ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cocoa-700 font-display text-2xl font-bold text-cream-50">{s.key}</span>
                <span className="flex-1"><span className="block text-2xl font-bold">{s.label}</span><span className="block text-lg opacity-70">{s.note}</span></span>
                <span className="text-lg font-bold">{s.delta === 0 ? 'Included' : s.delta > 0 ? `+${thb(s.delta)}` : `−${thb(-s.delta)}`}</span>
                {draft.size === s.key && <Check size={24} />}
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          isSide ? (
            <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-8 text-center dark:bg-night-900">
              <p className="text-2xl font-bold">No sweetness needed 🎉</p>
              <p className="mt-1 text-lg opacity-75">Sides and sets come just right already. Tap Continue.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {SWEETS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => patch({ sweetness: s.label })}
                  className={`flex min-h-[104px] items-center gap-4 rounded-3xl border-2 p-4 text-left transition active:scale-[0.99] ${draft.sweetness === s.label ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cocoa-700/10"><s.icon size={24} /></span>
                  <span><span className="block text-xl font-bold">{s.label}</span><span className="block opacity-70">{s.note}</span></span>
                  {draft.sweetness === s.label && <Check size={22} className="ml-auto" />}
                </button>
              ))}
            </div>
          )
        )}

        {step === 4 && (
          <div className="grid gap-3">
            {toppings.filter((t) => t.is_available).map((t) => {
              const q = draft.toppingQty[t.id] || 0;
              return (
                <div key={t.id} className={`flex items-center gap-3 rounded-3xl border-2 p-3 ${q > 0 ? 'border-cocoa-700 bg-cocoa-700/[0.07]' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}>
                  <img src={imgSrc(t.image_url)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
                  <span className="flex-1"><span className="block text-lg font-bold leading-tight">{t.name}</span><span className="block font-semibold text-cocoa-600 dark:text-cream-300">+{thb(t.price)} each</span></span>
                  <span className="flex items-center gap-1">
                    <button onClick={() => setTopQty(t.id, q - 1)} className="flex h-12 w-12 items-center justify-center rounded-full border border-cocoa-700/25" aria-label={`Less ${t.name}`}><Minus size={20} /></button>
                    <span className="w-8 text-center text-xl font-bold">{q}</span>
                    <button onClick={() => setTopQty(t.id, q + 1)} className="flex h-12 w-12 items-center justify-center rounded-full bg-cocoa-700 text-cream-50" aria-label={`More ${t.name}`}><Plus size={20} /></button>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {step === 5 && item && (
          <div className="grid gap-3">
            <div className="flex gap-4 rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
              <img src={imgSrc(item.image_url)} alt="" className="h-24 w-24 shrink-0 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
              <div className="flex-1">
                <p className="text-2xl font-bold">{item.name}</p>
                <p className="text-lg opacity-75">{draft.temp === 'iced' ? (isSide ? 'Take home' : 'Iced') : isSide ? 'Eat here' : 'Hot'} · Size {draft.size}{!isSide && ` · ${draft.sweetness}`}</p>
                <p className="text-lg opacity-75">{toppingLines.length ? toppingLines.map((t) => `${t.qty}× ${t.name}`).join(', ') : 'No toppings'}</p>
              </div>
              <button onClick={() => setStep(1)} className="h-fit rounded-full border border-cocoa-700/25 px-4 py-2 font-bold">Edit</button>
            </div>
            <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 dark:bg-night-900">
              <label className="flex items-center gap-2 text-lg font-bold"><User size={20} /> Your name <span className="font-normal opacity-60">(so we can call you)</span></label>
              <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="e.g. Mali" className="mt-2 min-h-[56px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 text-xl outline-none focus:border-cocoa-700" />
              <label className="mt-4 flex items-center gap-2 text-lg font-bold"><Clock size={20} /> Pickup time</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PICKUPS.map((p) => (
                  <button key={p} onClick={() => patch({ pickup: p })} className={`min-h-[52px] rounded-2xl border px-3 font-semibold ${draft.pickup === p ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/25'}`}>{p}</button>
                ))}
              </div>
              <label className="mt-4 flex items-center gap-2 text-lg font-bold"><MessageSquare size={20} /> Special requests / allergies <span className="font-normal opacity-60">(optional)</span></label>
              <textarea value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} rows={2} placeholder="e.g. peanut allergy — please be careful, less ice…" className="mt-2 min-h-[64px] w-full rounded-2xl border border-cocoa-700/25 bg-transparent px-4 py-3 text-xl outline-none focus:border-cocoa-700" />
              <p className="mt-1 text-sm opacity-60">Saved with your order — our kitchen reads every note.</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-lg font-bold">How many bowls?</span>
                <span className="flex items-center gap-2">
                  <button onClick={() => patch({ qty: Math.max(1, draft.qty - 1) })} className="flex h-12 w-12 items-center justify-center rounded-full border border-cocoa-700/25" aria-label="One less"><Minus size={20} /></button>
                  <span className="w-10 text-center text-2xl font-bold">{draft.qty}</span>
                  <button onClick={() => patch({ qty: Math.min(10, draft.qty + 1) })} className="flex h-12 w-12 items-center justify-center rounded-full bg-cocoa-700 text-cream-50" aria-label="One more"><Plus size={20} /></button>
                </span>
              </div>
            </div>
            <div className="rounded-3xl border border-cocoa-700/15 bg-cream-50 p-4 text-lg dark:bg-night-900">
              <p className="flex justify-between"><span>Bowl ({thb(num(item.price))}{sizeDelta !== 0 && ` ${sizeDelta > 0 ? '+' : '−'}${thb(Math.abs(sizeDelta))} size`})</span><span className="font-bold">{thb((num(item.price) + sizeDelta) * draft.qty)}</span></p>
              <p className="flex justify-between"><span>Toppings</span><span className="font-bold">{thb(toppingTotal * draft.qty)}</span></p>
              <p className="mt-2 flex justify-between border-t border-cocoa-700/15 pt-2 text-2xl font-bold"><span>Total</span><span>{thb(total)}</span></p>
            </div>
          </div>
        )}

        {step === 6 && item && (
          <div className="grid gap-3">
            <div className="rounded-3xl bg-cocoa-700 p-6 text-center text-cream-50">
              <p className="text-lg opacity-80">You pay</p>
              <p className="font-display text-5xl font-bold">{thb(total)}</p>
              <p className="mt-1 opacity-80">{draft.qty}× {item.name}</p>
            </div>
            {PAYMENTS.map((p) => (
              <button
                key={p.key}
                onClick={() => patch({ payment: p.key })}
                className={`flex min-h-[88px] items-center gap-4 rounded-3xl border-2 p-4 text-left ${draft.payment === p.key ? 'border-cocoa-700 bg-cocoa-700/10' : 'border-cocoa-700/15 bg-cream-50 dark:bg-night-900'}`}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cocoa-700/10"><p.icon size={24} /></span>
                <span className="flex-1"><span className="block text-xl font-bold">{p.label}</span><span className="block opacity-70">{p.note}</span></span>
                {draft.payment === p.key && <Check size={22} />}
              </button>
            ))}
            {draft.payment === 'promptpay' && (
              <div className="grid gap-3 rounded-3xl border-2 border-dashed border-cocoa-700/30 bg-cream-50 p-5 text-center dark:bg-night-900">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(`NamTofuWanchai PromptPay ${settings?.phone || '081-234-5678'} Amount ${total} THB`)}`}
                  alt="PromptPay QR code"
                  width={220}
                  height={220}
                  loading="lazy"
                  className="mx-auto h-44 w-44 rounded-2xl border border-cocoa-700/15 bg-white object-contain p-1"
                />
                <p className="text-lg"><strong>Scan to pay {thb(total)}</strong><br />PromptPay: <strong className="font-mono">{settings?.phone || '081-234-5678'}</strong></p>
                <button
                  type="button"
                  onClick={() => { try { navigator.clipboard.writeText(settings?.phone || '081-234-5678'); } catch { /* ignore */ } }}
                  className="mx-auto min-h-[48px] rounded-2xl border border-cocoa-700/25 px-5 font-bold"
                >
                  Copy PromptPay number
                </button>
                <p className="text-sm opacity-70">Pay in your banking app, then tap “Pay & finish”. Show the slip at pickup.</p>
              </div>
            )}
            {hasFreeTopping() && (
              <p className="rounded-2xl bg-green-600/15 p-4 text-center text-lg font-bold text-green-800 dark:text-green-200">
                You earned a FREE topping ({getStamps()}/{STAMPS_GOAL} stamps)! Add any topping in step 4 — we will make it free at pickup.
              </p>
            )}
            {orderError && <p className="rounded-2xl bg-red-500/15 p-4 text-lg font-semibold text-red-800 dark:text-red-200">{orderError}</p>}
            <button
              onClick={placeOrder}
              disabled={placing || soldOut}
              className="flex min-h-[68px] items-center justify-center gap-2 rounded-3xl bg-cocoa-700 text-2xl font-bold text-cream-50 shadow-lg transition hover:bg-cocoa-600 active:scale-[0.99] disabled:opacity-50"
            >
              {placing ? 'Sending...' : <><Wallet size={24} /> Pay {thb(total)} & finish</>}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center opacity-70"><Sparkles size={16} /> Free smiles included · Pickup at the front of our home</p>
          </div>
        )}
      </motion.div>

      {step < 6 && (
        <button
          onClick={next}
          disabled={!canNext()}
          className="mt-4 flex min-h-[64px] w-full items-center justify-center gap-2 rounded-3xl bg-cocoa-700 text-2xl font-bold text-cream-50 shadow-lg transition hover:bg-cocoa-600 active:scale-[0.99] disabled:opacity-40"
        >
          {step === 5 ? 'Looks good — continue' : step === 0 ? 'Choose this bowl' : 'Continue'} <ArrowRight size={24} />
        </button>
      )}
      {step === 0 && <p className="mt-2 text-center opacity-60">Or go back <Link to="/#menu" className="font-bold underline">to the menu</Link></p>}
    </div>
  );
}
