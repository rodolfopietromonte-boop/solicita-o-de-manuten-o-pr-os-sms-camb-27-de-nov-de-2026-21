import {
  getSupabaseClients,
  type ApiRequest,
  type ApiResponse,
} from './_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { db, authClient } = getSupabaseClients();
  return res.status(200).json({
    ok: true,
    supabaseConfigured: Boolean(db && authClient),
  });
}
