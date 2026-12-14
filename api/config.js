// Vercel serverless function: hands the browser the PUBLIC Supabase settings.
// Only the URL + anon (publishable) key ever leave the server. The service-role
// key is never returned, never read here, and never touches frontend code.
export default function handler(req, res) {
  const url = process.env.SUPABASE_URL || '';
  const anon = process.env.SUPABASE_ANON_KEY || '';
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (!url || !anon) {
    res.status(200).json({ configured: false });
    return;
  }
  res.status(200).json({ configured: true, url, anonKey: anon });
}
