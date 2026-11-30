import crypto from 'node:crypto';
import {
  authorizeStaff,
  clean,
  getSupabaseClients,
  stamp,
  type ApiRequest,
  type ApiResponse,
} from '../../_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { db, authClient } = getSupabaseClients();
  if (!db || !authClient) {
    return res.status(503).json({
      error: 'Configure as variáveis de ambiente do Supabase na Vercel.',
    });
  }

  try {
    const staffProfile = await authorizeStaff(req, db, authClient);
    if (!staffProfile) {
      return res.status(401).json({
        error:
          'Sessão inválida ou conta sem autorização para atualizar o status.',
      });
    }

    const status = clean(req.body?.status, 40);
    const allowedStatuses = [
      'Recebida',
      'Em Triagem',
      'Em Execução',
      'Aguardando Peça',
      'Concluída',
    ];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Status de atendimento inválido.' });
    }

    const rawProtocol = clean(req.query?.protocol, 60);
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

    const order = data.payload as Record<string, any>;
    const now = stamp();
    const actorBase = clean(req.body?.actor, 80) || staffProfile.name;
    const actor = actorBase.toLowerCase().includes(staffProfile.email)
      ? actorBase
      : `${actorBase} (${staffProfile.email})`;

    order.status = status;
    order.updatedAt = now;
    order.assignedTechnician =
      clean(req.body?.assignedTechnician, 120) || order.assignedTechnician;
    order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
    order.timeline.push({
      id: `evt-${crypto.randomUUID()}`,
      at: now,
      status,
      actor,
      note:
        clean(req.body?.note, 500) || `Status atualizado para "${status}".`,
    });

    const { error: updateError } = await db
      .from('maintenance_orders')
      .update({ payload: order })
      .eq('protocol', protocol);

    if (updateError) throw updateError;
    return res.status(200).json({ order });
  } catch (error) {
    console.error('[update-order-progress] request failed', error);
    return res
      .status(500)
      .json({ error: 'Falha ao atualizar o status da Ordem de Serviço.' });
  }
}
