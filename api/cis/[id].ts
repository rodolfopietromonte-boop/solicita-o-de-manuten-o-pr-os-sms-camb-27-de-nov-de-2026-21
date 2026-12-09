import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;
const CI_PREFIX = 'CI-HIST-';
const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || /maintenance_cis/i.test(error.message || '');
}

async function listCis(): Promise<Record<string, any>[]> {
  const primary = await db!.from('maintenance_cis').select('payload').order('saved_at', { ascending: false });
  if (!primary.error) {
    return (primary.data || []).map((row) => row.payload as Record<string, any>);
  }
  if (!isMissingTableError(primary.error)) throw primary.error;

  const fallback = await db!
    .from('maintenance_orders')
    .select('payload')
    .like('protocol', `${CI_PREFIX}%`)
    .order('created_at', { ascending: false });
  if (fallback.error) throw fallback.error;
  return (fallback.data || [])
    .map((row) => row.payload as Record<string, any>)
    .sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!db || !authClient) {
    return res.status(503).json({ error: 'Configure as variáveis de ambiente do Supabase na Vercel.' });
  }

  try {
    const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Autenticação obrigatória.' });

    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    const email = authData.user?.email?.trim().toLowerCase();
    if (authError || !authData.user || !email) {
      return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });
    }

    const isMaster = email === masterEmail;
    const { data: member, error: memberError } = await db
      .from('maintenance_staff')
      .select('active')
      .eq('email', email)
      .maybeSingle();
    if (memberError) throw memberError;
    if (!isMaster && (!member?.active || !authData.user.email_confirmed_at)) {
      return res.status(403).json({ error: 'Conta sem autorização para gerenciar C.I.s.' });
    }

    const rawId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
    const id = decodeURIComponent(String(rawId || '')).trim();
    if (!id) return res.status(400).json({ error: 'ID da C.I. inválido.' });

    if (req.method === 'PATCH') {
      const existing = await listCis();
      const current = existing.find((item) => item.id === id || item.data?.numeroCI === id);
      if (!current) {
        return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
      }

      const targetId = String(current.id);
      const nextData =
        req.body?.data && typeof req.body.data === 'object'
          ? { ...(req.body.data as Record<string, any>) }
          : { ...(current.data || {}) };

      if (typeof req.body?.idEciga === 'string') {
        nextData.idEciga = clean(req.body.idEciga, 120);
      }

      const updated = {
        ...current,
        savedBy: email,
        data: nextData,
      };

      const primary = await db
        .from('maintenance_cis')
        .update({ payload: updated })
        .eq('id', targetId)
        .select('id');

      if (!primary.error && Array.isArray(primary.data) && primary.data.length > 0) {
        return res.status(200).json({ item: updated });
      }
      if (primary.error && !isMissingTableError(primary.error)) {
        throw primary.error;
      }

      const fb = await db
        .from('maintenance_orders')
        .update({ payload: updated })
        .eq('protocol', `${CI_PREFIX}${targetId}`)
        .select('protocol');
      if (fb.error) throw fb.error;

      return res.status(200).json({ item: updated });
    }

    if (req.method === 'DELETE') {
      const primary = await db.from('maintenance_cis').delete().eq('id', id);
      if (!primary.error) {
        const cis = await listCis();
        return res.status(200).json({ deleted: true, id, cis });
      }
      if (!isMissingTableError(primary.error)) throw primary.error;

      const fb = await db.from('maintenance_orders').delete().eq('protocol', `${CI_PREFIX}${id}`);
      if (fb.error) throw fb.error;
      const cis = await listCis();
      return res.status(200).json({ deleted: true, id, cis });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('[ci-by-id] request failed', error);
    return res.status(500).json({ error: 'Falha ao atualizar a C.I. no histórico.' });
  }
}
