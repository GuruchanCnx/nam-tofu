import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { api, fetchCached, imgSrc, thb, TTL_MENU, PLACEHOLDER_IMG, type MenuItem } from '../lib/store';

interface Msg { from: 'bot' | 'user'; text: string; itemId?: number }

const QUICK = ['Best for kids?', 'No sugar for grandma', 'Something cold', 'Cheapest breakfast'];

function answer(q: string, menu: MenuItem[]): Msg {
  const s = q.toLowerCase();
  const avail = menu.filter((m) => m.is_available);
  const pick = (m?: MenuItem, text?: string): Msg => ({
    from: 'bot',
    text: text || (m ? `Try our ${m.name} (${thb(m.price)}) — ${m.short_tag || 'a house favourite'}. Tap below to order it.` : 'Our ginger pudding is the safest happy choice.'),
    itemId: m?.id,
  });
  if (/kid|child|small|soft/.test(s)) {
    const m = avail.find((x) => x.category === 'bowls' && /classic/i.test(x.name)) || avail.find((x) => x.category === 'bowls');
    return pick(m, m ? `For kids we suggest ${m.name} (${thb(m.price)}) — soft, silky and not too sweet. Choose “Less sweet” at step 4.` : undefined);
  }
  if (/sugar|diabet|grandma|old|health/.test(s)) {
    const m = avail.find((x) => /classic|soy/i.test(x.name)) || avail[0];
    return pick(m, m ? `For grandma: ${m.name} with “No sugar” — gentle and light. We can add lotus seed for softness.` : undefined);
  }
  if (/cold|iced|ice|hot day|refresh/.test(s)) {
    const m = avail.find((x) => x.serves_iced) || avail[0];
    return pick(m, m ? `Something cold: ${m.name} (${thb(m.price)}) over ice. Add tapioca pearls for extra fun!` : undefined);
  }
  if (/cheap|budget|value|student/.test(s)) {
    const m = [...avail].sort((a, b) => Number(a.price) - Number(b.price))[0];
    return pick(m, m ? `Best value: ${m.name} at just ${thb(m.price)}. The Morning Combo Set (฿60) feeds two snacks.` : undefined);
  }
  if (/best|popular|recommend|famous|love/.test(s)) {
    const m = avail.find((x) => x.is_best_seller) || avail[0];
    return pick(m, m ? `Most loved: ${m.name} (${thb(m.price)}) — ${m.short_tag || 'our best seller'}. Regulars order it with red bean.` : undefined);
  }
  if (/hour|open|close|where|address|pickup|location|map/.test(s)) {
    return { from: 'bot', text: 'We are open every day 7:00 AM – 2:00 PM at 15/4 Soi 2, Walai Road, Haiya. Pickup is at the front of our home — look for the little Nam Tofu sign!' };
  }
  if (/price|much|menu/.test(s)) {
    return { from: 'bot', text: `Bowls ${thb(30)}–${thb(60)}, toppings ${thb(8)}–${thb(12)}. Everything is made fresh each morning. Want the best seller?` };
  }
  const m = avail.find((x) => x.is_best_seller) || avail[0];
  return pick(m);
}

export default function AssistantChat() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: 'Sawadee! I am Mali Bot — ask me what to eat. Try “Best for kids?”' }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const itemMap = useMemo(() => Object.fromEntries(menu.map((m) => [m.id, m])), [menu]);

  useEffect(() => {
    fetchCached('ntw_home', TTL_MENU, async () => {
      const [m, t, s] = await Promise.all([api.menuList(), api.toppingsList(), api.settingsGet()]);
      return { m, t, s };
    }).then((d) => setMenu(d.m)).catch(() => {});
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open, typing]);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setMsgs((p) => [...p, { from: 'user', text: clean }]);
    setInput('');
    setTyping(true);
    setTimeout(() => {
      setMsgs((p) => [...p, answer(clean, menu)]);
      setTyping(false);
    }, 450);
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Ask Mali Bot for help"
          className="fixed bottom-44 right-3 z-40 flex h-16 w-16 items-center justify-center rounded-full bg-cocoa-700 text-cream-50 shadow-xl transition hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6"
        >
          <Bot size={28} />
        </button>
      )}
      {open && (
        <div className="fixed bottom-44 right-3 z-50 flex h-[480px] max-h-[70vh] w-[calc(100vw-24px)] max-w-sm flex-col overflow-hidden rounded-3xl border border-cocoa-700/20 bg-cream-50 shadow-2xl dark:bg-night-900 sm:bottom-6 sm:right-6" role="dialog" aria-label="Mali Bot chat">
          <div className="flex items-center gap-2 bg-cocoa-700 px-4 py-3 text-cream-50">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-50/20"><Sparkles size={20} /></span>
            <div className="flex-1">
              <p className="font-bold leading-tight">Mali Bot</p>
              <p className="text-xs opacity-80">Menu helper · answers instantly</p>
            </div>
            <button onClick={() => setOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="Close chat"><X size={20} /></button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {msgs.map((m, i) => (
              <div key={i} className={m.from === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug ${m.from === 'user' ? 'bg-cocoa-700 text-cream-50' : 'bg-cocoa-700/[0.08]'}`}>
                  {m.text}
                  {m.itemId && itemMap[m.itemId] && (
                    <button onClick={() => { setOpen(false); nav(`/order?item=${m.itemId}`); }} className="mt-2 flex w-full items-center gap-2 rounded-xl bg-cream-50 p-2 text-left shadow dark:bg-night-800">
                      <img src={imgSrc(itemMap[m.itemId].image_url)} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
                      <span className="flex-1 text-sm font-bold">Order {itemMap[m.itemId].name} · {thb(itemMap[m.itemId].price)}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
            {typing && <p className="text-sm opacity-60">Mali is thinking…</p>}
            <div ref={bottomRef} />
          </div>
          <div className="flex flex-wrap gap-1.5 px-3 pb-1">
            {QUICK.map((q) => (
              <button key={q} onClick={() => send(q)} className="rounded-full border border-cocoa-700/25 px-3 py-1.5 text-xs font-bold hover:bg-cocoa-700/10">{q}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask: best for kids?" className="min-h-[48px] flex-1 rounded-2xl border border-cocoa-700/25 bg-transparent px-4 outline-none focus:border-cocoa-700" />
            <button type="submit" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cocoa-700 text-cream-50" aria-label="Send"><Send size={19} /></button>
          </form>
        </div>
      )}
    </>
  );
}
