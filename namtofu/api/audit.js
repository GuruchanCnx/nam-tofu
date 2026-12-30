import supabase from './db-client.js';

function parseValue(v) {
  if (v === null || v === undefined) return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null' || v === '') return null;
  if (/^-?\d+(\.\d+)?$/.test(String(v).trim())) return Number(v);
  return v;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const limit = Math.min(Number(req.query.limit || 100), 300);
      const { data, error } = await supabase.from('audit_history').select('*').order('id', { ascending: false }).limit(limit);
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const b = req.body || {};
      const payload = {
        entity_type: b.entity_type || 'menu',
        entity_id: String(b.entity_id ?? ''),
        action: b.action || 'update',
        field_name: b.field_name || '',
        old_value: b.old_value === undefined || b.old_value === null ? null : String(b.old_value),
        new_value: b.new_value === undefined || b.new_value === null ? null : String(b.new_value),
        actor: b.actor || 'staff',
        actor_role: b.actor_role || 'staff',
        undone: false,
      };
      const { data, error } = await supabase.from('audit_history').insert(payload).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: 'id is required' });
      const { data: entry, error: findErr } = await supabase.from('audit_history').select('*').eq('id', b.id).single();
      if (findErr) throw findErr;
      if (entry.undone) return res.status(400).json({ error: 'Already undone' });
      if (b.revert && entry.field_name && entry.entity_id) {
        const table = entry.entity_type === 'topping' ? 'toppings' : entry.entity_type === 'setting' ? 'store_settings' : 'menu_items';
        const patch = { [entry.field_name]: parseValue(entry.old_value) };
        if (table === 'menu_items' || table === 'store_settings') patch.updated_at = new Date().toISOString();
        const isNumId = /^\d+$/.test(String(entry.entity_id));
        const { error: revErr } = await supabase.from(table).update(patch).eq('id', isNumId ? Number(entry.entity_id) : entry.entity_id);
        if (revErr) throw revErr;
      }
      const { data, error } = await supabase.from('audit_history').update({ undone: true }).eq('id', b.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API audit error:', err);
    return res.status(500).json({ error: err.message });
  }
}
