import supabase from './db-client.js';

function bangkokHour(iso) {
  const d = new Date(iso);
  return (d.getUTCHours() + 7) % 24;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const [menuRes, topRes, ordRes] = await Promise.all([
      supabase.from('menu_items').select('*').order('sort_order', { ascending: true }),
      supabase.from('toppings').select('*').order('name', { ascending: true }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
    ]);
    if (menuRes.error) throw menuRes.error;
    if (topRes.error) throw topRes.error;
    if (ordRes.error) throw ordRes.error;
    const menu = menuRes.data || [];
    const toppings = topRes.data || [];
    const orders = ordRes.data || [];

    const lowStockMenu = menu.filter((m) => Number(m.stock_qty || 0) <= Number(m.low_stock_threshold ?? 5));
    const lowStockToppings = toppings.filter((t) => Number(t.stock_qty || 0) <= Number(t.low_stock_threshold ?? 5));

    const now = Date.now();
    const expiring = toppings.map((t) => {
      if (!t.expiry_date) return null;
      const daysLeft = Math.ceil((new Date(t.expiry_date).getTime() - now) / 86400000);
      return { ...t, daysLeft };
    }).filter(Boolean).filter((t) => t.daysLeft <= 4).sort((a, b) => a.daysLeft - b.daysLeft);

    const hourlyMap = {};
    const itemCounts = {};
    const toppingCounts = {};
    let revenue = 0;
    orders.forEach((o) => {
      const h = bangkokHour(o.created_at);
      hourlyMap[h] = (hourlyMap[h] || 0) + 1;
      revenue += Number(o.total || 0);
      (o.items || []).forEach((line) => {
        const q = Number(line.qty || 1);
        itemCounts[line.name || 'Bowl'] = (itemCounts[line.name || 'Bowl'] || 0) + q;
        (line.toppings || []).forEach((tp) => {
          toppingCounts[tp.name || 'Topping'] = (toppingCounts[tp.name || 'Topping'] || 0) + Number(tp.qty || 1) * q;
        });
      });
    });
    const hours = [];
    for (let h = 6; h <= 15; h++) hours.push({ hour: h, count: hourlyMap[h] || 0 });
    let peakHour = 8;
    let peakCount = -1;
    hours.forEach(({ hour, count }) => { if (count > peakCount) { peakCount = count; peakHour = hour; } });

    const distinctDays = Math.max(1, new Set(orders.map((o) => new Date(o.created_at).toDateString())).size);
    const avgDaily = orders.length === 0 ? 12 : Math.max(6, Math.round(orders.length / distinctDays));
    const suggestedBatches = {
      soyLiters: Math.ceil(avgDaily * 0.35),
      puddingTrays: Math.ceil(avgDaily * 0.18),
      patongkoSets: Math.ceil(avgDaily * 0.28),
      gingerLiters: Math.ceil(avgDaily * 0.12),
    };
    const topItems = Object.entries(itemCounts).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5);
    const topToppings = Object.entries(toppingCounts).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5);

    // 3-day demand forecast: weekend mornings run ~25% busier in Haiya.
    const forecast = [];
    const nowBkk = new Date(Date.now() + 7 * 3600 * 1000);
    for (let i = 1; i <= 3; i++) {
      const d = new Date(nowBkk.getTime() + i * 86400000);
      const dow = d.getUTCDay();
      const weekend = dow === 0 || dow === 6;
      const expected = Math.round(avgDaily * (weekend ? 1.25 : 1));
      forecast.push({ date: d.toISOString().slice(0, 10), weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow], expected, weekend });
    }
    // Auto reorder draft: bring every low item up to 3x threshold.
    const reorderDraft = [...lowStockMenu.map((m) => ({ type: 'menu', id: m.id, name: m.name, orderQty: Math.max(0, Number(m.low_stock_threshold || 5) * 3 - Number(m.stock_qty || 0)) })),
      ...lowStockToppings.map((t) => ({ type: 'topping', id: t.id, name: t.name, orderQty: Math.max(0, Number(t.low_stock_threshold || 5) * 3 - Number(t.stock_qty || 0)) }))].filter((r) => r.orderQty > 0);

    return res.status(200).json({
      lowStockMenu, lowStockToppings, expiring, hourly: hours, peakHour,
      totalOrders: orders.length, revenue, avgDaily, suggestedBatches,
      topItems, topToppings, forecast, reorderDraft, generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('API insights error:', err);
    return res.status(500).json({ error: err.message });
  }
}
