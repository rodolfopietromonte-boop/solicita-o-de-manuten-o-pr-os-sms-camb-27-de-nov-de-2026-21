import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const stamp = () => new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date());

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'PATCH') return res.status(405).json({ error: 'Método não permitido.' });
  if (!db || !authClient) return res.status(503).json({ error: 'Configure as variáveis de ambiente do Supabase na Vercel.' });

  try {
    const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Autenticação obrigatória.' });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    const email = authData.user?.email?.trim().toLowerCase();
    if (authError || !authData.user || !email) return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });

    const isMaster = email === masterEmail;
    const { data: member, error: memberError } = await db.from('maintenance_staff').select('active').eq('email', email).maybeSingle();
    if (memberError) throw memberError;
    if (!isMaster && (!member?.active || !authData.user.email_confirmed_at)) {
      return res.status(403).json({ error: 'Conta sem autorização para atualizar o status.' });
    }

    const status = clean(req.body?.status, 40);
    const allowedStatuses = ['Recebida', 'Em Triagem', 'Em Execução', 'Aguardando Peça', 'Concluída'];
    if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Status de atendimento inválido.' });

    const protocol = clean(req.query.protocol, 40).toUpperCase();
    const { data, error } = await db.from('maintenance_orders').select('payload').eq('protocol', protocol).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });

    const order = data.payload as Record<string, any>;
    const now = stamp();
    const actorName = clean(req.body?.actor, 80) || email.split('@')[0];
    order.status = status;
    order.updatedAt = now;
    order.assignedTechnician = clean(req.body?.assignedTechnician, 120) || order.assignedTechnician;
    order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
    order.timeline.push({
      id: `evt-${crypto.randomUUID()}`,
      at: now,
      status,
      actor: `${actorName} (${email})`,
      note: clean(req.body?.note, 500) || `Status atualizado para "${status}".`,
    });

    const { error: updateError } = await db.from('maintenance_orders').update({ payload: order }).eq('protocol', protocol);
    if (updateError) throw updateError;
    return res.status(200).json({ order });
  } catch (error) {
    console.error('[update-order-progress] request failed', error);
    return res.status(500).json({ error: 'Falha ao atualizar o status da Ordem de Serviço.' });
  }
}
