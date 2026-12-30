import supabase from './db-client.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 4 * 1024 * 1024;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { fileName, fileBase64, contentType } = req.body || {};
    if (!fileName || !fileBase64) return res.status(400).json({ error: 'fileName and fileBase64 are required' });
    if (contentType && !ALLOWED.includes(contentType)) return res.status(400).json({ error: 'Only JPG, PNG, WebP or GIF photos please' });
    const buffer = Buffer.from(fileBase64, 'base64');
    if (buffer.length > MAX_BYTES) return res.status(400).json({ error: 'Photo is too big (max 4 MB)' });
    const safe = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const path = `menu/${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from('menu-photos').upload(path, buffer, { contentType: contentType || 'image/jpeg', upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from('menu-photos').getPublicUrl(path);
    return res.status(200).json({ url: data.publicUrl, path });
  } catch (err) {
    console.error('API upload error:', err);
    return res.status(500).json({ error: err.message });
  }
}
