import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      let q = supabase.from('menu_items').select('*').order('sort_order', { ascending: true });
      if (req.query.available === '1' || req.query.available === 'true') q = q.eq('is_available', true);
      if (req.query.category) q = q.eq('category', String(req.query.category));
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
        category: b.category || 'bowls',
        description: b.description || null,
        short_tag: b.short_tag || null,
        price: Number(b.price ?? 0),
        image_url: b.image_url || null,
        is_available: b.is_available ?? true,
        is_best_seller: b.is_best_seller ?? false,
        sort_order: Number(b.sort_order ?? 99),
        serves_hot: b.serves_hot ?? true,
        serves_iced: b.serves_iced ?? true,
        stock_qty: Number(b.stock_qty ?? 0),
        low_stock_threshold: Number(b.low_stock_threshold ?? 5),
        unit: b.unit || 'bowls',
        updated_at: new Date().toISOString(),
      };
      if (!payload.name) return res.status(400).json({ error: 'Name is required' });
      const { data, error } = await supabase.from('menu_items').insert(payload).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: 'id is required' });
      const { id, created_at, ...rest } = b;
      const payload = { ...rest, updated_at: new Date().toISOString() };
      if (payload.price !== undefined) payload.price = Number(payload.price);
      if (payload.stock_qty !== undefined) payload.stock_qty = Number(payload.stock_qty);
      if (payload.sort_order !== undefined) payload.sort_order = Number(payload.sort_order);
      if (payload.low_stock_threshold !== undefined) payload.low_stock_threshold = Number(payload.low_stock_threshold);
      const { data, error } = await supabase.from('menu_items').update(payload).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'DELETE') {
      const id = (req.body && req.body.id) || req.query.id;
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { error } = await supabase.from('menu_items').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API menu error:', err);
    return res.status(500).json({ error: err.message });
  }
}
