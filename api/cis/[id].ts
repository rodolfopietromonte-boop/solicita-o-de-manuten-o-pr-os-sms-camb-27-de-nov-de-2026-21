import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authorizeStaff, hasServerSupabaseConfig, supabaseRest } from '../../lib/supabaseRest';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!hasServerSupabaseConfig()) return res.status(503).json({ error: 'Configure as variáveis do Supabase no servidor.' });
  if (req.method !== 'PATCH' && req.method !== 'DELETE') return res.status(405).json({ error: 'Método não permitido.' });

  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sessão obrigatória.' });

  try {
    const staff = await authorizeStaff(token);
    if (!staff) return res.status(403).json({ error: 'Sessão inválida ou conta sem autorização.' });
    const id = String(req.query.id || '').trim();
    if (!id) return res.status(400).json({ error: 'Identificador da C.I. inválido.' });
    const query = new URLSearchParams({ id: `eq.${id}` });

    if (req.method === 'DELETE') {
      await supabaseRest(`ci_documents?${query.toString()}`, { method: 'DELETE' });
      return res.json({ ok: true });
    }

    const selectQuery = new URLSearchParams({ select: 'payload', id: `eq.${id}`, limit: '1' });
    const rows = await supabaseRest(`ci_documents?${selectQuery.toString()}`) as Array<{ payload: Record<string, unknown> }>;
    if (!rows[0]) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
    let payload = rows[0].payload;
    if (typeof req.body?.idEciga === 'string') {
      payload = { ...payload, idEciga: req.body.idEciga.trim().slice(0, 120) };
    }
    if (req.body?.data && typeof req.body.data === 'object') payload = req.body.data;

    await supabaseRest(`ci_documents?${query.toString()}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ payload }),
    });
    return res.json({ item: { id, data: payload } });
  } catch (error) {
    console.error('[ci-item-api] request failed', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Falha ao atualizar a C.I.' });
  }
}
