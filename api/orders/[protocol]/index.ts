import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;
const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!db || !authClient) {
    return res.status(503).json({ error: 'Configure as variáveis de ambiente do Supabase na Vercel.' });
  }

  const protocol = clean(req.query.protocol, 40).toUpperCase();
  if (!protocol) {
    return res.status(400).json({ error: 'Protocolo inválido.' });
  }

  try {
    if (req.method === 'GET') {
      const { data, error } = await db
        .from('maintenance_orders')
        .select('payload')
        .eq('protocol', protocol)
        .maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
      return res.status(200).json({ order: data.payload });
    }

    if (req.method === 'DELETE') {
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
        return res.status(403).json({ error: 'Conta sem autorização para excluir Ordens de Serviço.' });
      }

      const reason = clean(req.body?.reason, 500);
      if (reason.length < 5) {
        return res.status(400).json({ error: 'Informe o motivo da exclusão (mínimo 5 caracteres).' });
      }

      const { data, error } = await db
        .from('maintenance_orders')
        .select('protocol')
        .eq('protocol', protocol)
        .maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });

      const { error: delError } = await db
        .from('maintenance_orders')
        .delete()
        .eq('protocol', protocol);
      if (delError) throw delError;

      return res.status(200).json({
        deleted: true,
        protocol,
        reason,
        deletedBy: email,
      });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('[order-by-protocol] request failed', error);
    return res.status(500).json({ error: 'Falha ao processar a solicitação.' });
  }
}
