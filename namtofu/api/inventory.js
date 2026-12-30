import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const limit = Math.min(Number(req.query.limit || 100), 300);
      const { data, error } = await supabase.from('inventory_logs').select('*').order('id', { ascending: false }).limit(limit);
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const b = req.body || {};
      const { item_type, item_id, change_qty, reason, actor } = b;
      if (!item_type || !item_id || change_qty === undefined) {
        return res.status(400).json({ error: 'item_type, item_id and change_qty are required' });
      }
      const table = item_type === 'topping' ? 'toppings' : 'menu_items';
      const { data: item, error: findErr } = await supabase.from(table).select('id, name, stock_qty').eq('id', item_id).single();
      if (findErr) throw findErr;
      const newQty = Math.max(0, Number(item.stock_qty || 0) + Number(change_qty));
      const { error: updErr } = await supabase.from(table).update({ stock_qty: newQty }).eq('id', item_id);
      if (updErr) throw updErr;
      const { data: log, error: logErr } = await supabase.from('inventory_logs').insert({
        item_type, item_id: Number(item_id), item_name: item.name,
        change_qty: Number(change_qty), new_qty: newQty,
        reason: reason || 'Adjustment', actor: actor || 'staff',
      }).select().single();
      if (logErr) throw logErr;
      return res.status(201).json({ log, new_qty: newQty });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API inventory error:', err);
    return res.status(500).json({ error: err.message });
  }
}
