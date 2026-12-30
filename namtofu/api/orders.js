import supabase from './db-client.js';

function makeCode() {
  const t = Date.now().toString(36).toUpperCase().slice(-4);
  const r = Math.floor(Math.random() * 90 + 10);
  return `NT-${t}${r}`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const limit = Math.min(Number(req.query.limit || 100), 500);
      let q = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(limit);
      if (req.query.status) q = q.eq('status', String(req.query.status));
      if (req.query.code) q = q.eq('order_code', String(req.query.code));
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.items || !Array.isArray(b.items) || b.items.length === 0) {
        return res.status(400).json({ error: 'Order needs at least one item' });
      }
      const now = new Date().toISOString();
      const payload = {
        order_code: b.order_code || makeCode(),
        customer_name: b.customer_name || 'Guest',
        items: b.items,
        subtotal: Number(b.subtotal ?? b.total ?? 0),
        total: Number(b.total ?? b.subtotal ?? 0),
        status: b.status || 'pending',
        payment_method: b.payment_method || 'cash',
        payment_status: b.payment_status || 'unpaid',
        pickup_time: b.pickup_time || 'As soon as possible',
        notes: b.notes || null,
        created_at: now,
        updated_at: now,
      };
      const { data, error } = await supabase.from('orders').insert(payload).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id && !b.order_code) return res.status(400).json({ error: 'id or order_code is required' });
      const { id, order_code, created_at, ...rest } = b;
      const payload = { ...rest, updated_at: new Date().toISOString() };
      let q = supabase.from('orders').update(payload);
      if (id) q = q.eq('id', id);
      else q = q.eq('order_code', order_code);
      const { data, error } = await q.select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'DELETE') {
      const id = (req.body && req.body.id) || req.query.id;
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { error } = await supabase.from('orders').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API orders error:', err);
    return res.status(500).json({ error: err.message });
  }
}
