import supabase from './db-client.js';

// Simple in-memory rate limit: max 8 login attempts per username per minute.
const attempts = new Map();
function tooMany(username) {
  const now = Date.now();
  const list = (attempts.get(username) || []).filter((t) => now - t < 60000);
  list.push(now);
  attempts.set(username, list);
  return list.length > 8;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('app_users').select('id, username, display_name, role, is_active, last_login').order('id', { ascending: true });
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const { username, password } = req.body || {};
      if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });
      const cleanUser = String(username).trim();
      if (tooMany(cleanUser.toLowerCase())) return res.status(429).json({ error: 'Too many tries. Please wait a minute and try again.' });
      const { data: user, error } = await supabase.from('app_users').select('*').eq('username', cleanUser).single();
      if (error || !user) return res.status(401).json({ error: 'Wrong username or password' });
      if (!user.is_active) return res.status(403).json({ error: 'This account is disabled' });
      if (user.password_text !== password) return res.status(401).json({ error: 'Wrong username or password' });
      await supabase.from('app_users').update({ last_login: new Date().toISOString() }).eq('id', user.id);
      return res.status(200).json({ id: user.id, username: user.username, display_name: user.display_name, role: user.role });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API auth error:', err);
    return res.status(500).json({ error: err.message });
  }
}
