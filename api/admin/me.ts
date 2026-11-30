import {
  authorizeStaff,
  getSupabaseClients,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { db, authClient } = getSupabaseClients();
  if (!db || !authClient) {
    return res.status(503).json({
      error:
        'Autenticação Supabase não configurada nas variáveis de ambiente da Vercel.',
    });
  }

  try {
    const authHeader = req.headers.authorization;
    const hasToken =
      typeof authHeader === 'string' && /^Bearer\s+.+$/i.test(authHeader);
    if (!hasToken) {
      return res.status(401).json({ error: 'Autenticação obrigatória.' });
    }

    const staffProfile = await authorizeStaff(req, db, authClient);
    if (!staffProfile) {
      return res.status(403).json({
        error:
          'Este e-mail não está autorizado na equipe de manutenção ou ainda não foi verificado.',
      });
    }

    return res.status(200).json({
      authorized: true,
      ...staffProfile,
    });
  } catch (error) {
    console.error('[admin-me] request failed', error);
    return res
      .status(500)
      .json({ error: 'Falha ao validar credenciais no servidor.' });
  }
}
