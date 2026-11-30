import {
  clean,
  getSupabaseClients,
  type ApiRequest,
  type ApiResponse,
} from '../../_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { db } = getSupabaseClients();
  if (!db) {
    return res.status(503).json({
      error:
        'Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.',
    });
  }

  try {
    const rawProtocol = clean(req.query?.protocol, 60);
    if (!rawProtocol) {
      return res.status(400).json({ error: 'Protocolo não informado.' });
    }

    const protocol = decodeURIComponent(rawProtocol).trim().toUpperCase();
    const { data, error } = await db
      .from('maintenance_orders')
      .select('payload')
      .eq('protocol', protocol)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res
        .status(404)
        .json({ error: 'Ordem de Serviço não encontrada.' });
    }

    return res.status(200).json({ order: data.payload });
  } catch (error) {
    console.error('[order-lookup] request failed', error);
    return res
      .status(500)
      .json({ error: 'Falha ao consultar a Ordem de Serviço.' });
  }
}
