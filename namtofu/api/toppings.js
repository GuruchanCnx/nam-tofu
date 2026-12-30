import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      let q = supabase.from('toppings').select('*').order('name', { ascending: true });
      if (req.query.available === '1' || req.query.available === 'true') q = q.eq('is_available', true);
      const { data, error } = await q;
      if (error) throw error;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const b = req.body || {};
      const payload = {
        name: b.name,
        thai_name: b.thai_name || null,
        price: Number(b.price ?? 0),
        image_url: b.image_url || null,
        is_available: b.is_available ?? true,
        stock_qty: Number(b.stock_qty ?? 0),
        low_stock_threshold: Number(b.low_stock_threshold ?? 5),
        unit: b.unit || 'servings',
        expiry_date: b.expiry_date || null,
      };
      if (!payload.name) return res.status(400).json({ error: 'Name is required' });
      const { data, error } = await supabase.from('toppings').insert(payload).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: 'id is required' });
      const { id, created_at, ...rest } = b;
      const payload = { ...rest };
      if (payload.price !== undefined) payload.price = Number(payload.price);
      if (payload.stock_qty !== undefined) payload.stock_qty = Number(payload.stock_qty);
      if (payload.low_stock_threshold !== undefined) payload.low_stock_threshold = Number(payload.low_stock_threshold);
      const { data, error } = await supabase.from('toppings').update(payload).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'DELETE') {
      const id = (req.body && req.body.id) || req.query.id;
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { error } = await supabase.from('toppings').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API toppings error:', err);
    return res.status(500).json({ error: err.message });
  }
}
