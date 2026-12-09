import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;

const clean = (value: unknown, max = 2000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const dateParts = (date = new Date()) => new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
}).formatToParts(date).reduce<Record<string, string>>((out, part) => { out[part.type] = part.value; return out; }, {});
const stamp = () => { const p = dateParts(); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };
const sla = (priority: string) => priority === 'Emergência' ? 'Atendimento imediato (até 2h)' : priority === 'Alta' ? 'Até 24 horas' : priority === 'Normal' ? 'Até 48 horas' : 'Até 72 horas úteis';

async function orders() {
  const { data, error } = await db!
    .from('maintenance_orders')
    .select('protocol, payload')
    .not('protocol', 'like', 'CI-HIST-%')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || [])
    .filter((row) => !String(row.protocol || '').startsWith('CI-HIST-') && Boolean(row.payload?.protocol))
    .map((row) => row.payload as Record<string, any>);
}

const CI_PREFIX = 'CI-HIST-';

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

async function upsertCi(entry: Record<string, any>): Promise<Record<string, any>[]> {
  const existing = await listCis();
  const normalizedNum = String(entry.data?.numeroCI || '').trim().toLowerCase();
  const duplicates = existing.filter(
    (item) => item.id !== entry.id && String(item.data?.numeroCI || '').trim().toLowerCase() === normalizedNum
  );

  const primary = await db!.from('maintenance_cis').upsert(
    { id: entry.id, numero_ci: entry.data?.numeroCI || '', saved_at: entry.savedAt, payload: entry },
    { onConflict: 'id' }
  );
  if (!primary.error) {
    for (const dup of duplicates) {
      await db!.from('maintenance_cis').delete().eq('id', dup.id);
    }
    return await listCis();
  }
  if (!isMissingTableError(primary.error)) throw primary.error;

  const fb = await db!.from('maintenance_orders').upsert(
    { protocol: `${CI_PREFIX}${entry.id}`, payload: entry },
    { onConflict: 'protocol' }
  );
  if (fb.error) throw fb.error;
  for (const dup of duplicates) {
    await db!.from('maintenance_orders').delete().eq('protocol', `${CI_PREFIX}${dup.id}`);
  }
  return await listCis();
}

async function patchCi(id: string, patch: { idEciga?: string; data?: Record<string, any>; savedBy?: string }): Promise<Record<string, any> | null> {
  const existing = await listCis();
  const current = existing.find((item) => item.id === id);
  if (!current) return null;

  const nextData = patch.data ? { ...patch.data } : { ...(current.data || {}) };
  if (typeof patch.idEciga === 'string') {
    nextData.idEciga = patch.idEciga;
  }
  const updated = { ...current, savedBy: patch.savedBy || current.savedBy, data: nextData };

  const primary = await db!.from('maintenance_cis').update({ payload: updated }).eq('id', id).select('id');
  if (!primary.error && Array.isArray(primary.data) && primary.data.length > 0) return updated;
  if (primary.error && !isMissingTableError(primary.error)) throw primary.error;

  const fb = await db!.from('maintenance_orders').update({ payload: updated }).eq('protocol', `${CI_PREFIX}${id}`).select('protocol');
  if (fb.error) throw fb.error;
  return updated;
}

async function deleteCi(id: string): Promise<Record<string, any>[]> {
  const primary = await db!.from('maintenance_cis').delete().eq('id', id);
  if (!primary.error) return await listCis();
  if (!isMissingTableError(primary.error)) throw primary.error;

  const fb = await db!.from('maintenance_orders').delete().eq('protocol', `${CI_PREFIX}${id}`);
  if (fb.error) throw fb.error;
  return await listCis();
}

async function clearCis(): Promise<void> {
  const primary = await db!.from('maintenance_cis').delete().neq('id', '');
  if (!primary.error) return;
  if (!isMissingTableError(primary.error)) throw primary.error;

  const fb = await db!.from('maintenance_orders').delete().like('protocol', `${CI_PREFIX}%`);
  if (fb.error) throw fb.error;
}

async function authorize(req: VercelRequest) {
  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !authClient) return null;
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user?.email) return null;
  const email = data.user.email.trim().toLowerCase();
  const { data: member } = await db!.from('maintenance_staff').select('*').eq('email', email).eq('active', true).maybeSingle();
  const isMaster = email === masterEmail;
  if (!isMaster && (!member || !data.user.email_confirmed_at)) return null;
  return { uid: data.user.id, email, name: member?.name || String(data.user.user_metadata?.full_name || email.split('@')[0]), role: isMaster ? 'master' : 'technician', isMaster };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!db || !authClient) return res.status(503).json({ error: 'Configure SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY na Vercel.' });
  try {
    const path = new URL(req.url || '/', 'https://vercel.invalid').pathname.replace(/^\/api/, '') || '/';
    if (path === '/health' && req.method === 'GET') return res.json({ ok: true });

    if (path === '/orders' && req.method === 'GET') {
      const q = clean(req.query.q, 120).toLowerCase();
      const status = clean(req.query.status, 40);
      const discipline = clean(req.query.discipline, 40);
      let list = await orders();
      if (status && status !== 'all') list = list.filter((o) => o.status === status);
      if (discipline && discipline !== 'all') list = list.filter((o) => o.discipline === discipline);
      if (q) list = list.filter((o) => [o.protocol, o.unit, o.sectorLocation, o.requesterName, o.title, o.equipmentName, o.assetTag, o.serialNumber, o.manufacturer, o.model, o.buildingSpecialty].some((v) => String(v || '').toLowerCase().includes(q)));
      return res.json({ orders: list });
    }

    const one = path.match(/^\/orders\/([^/]+)$/);
    if (one && req.method === 'GET') {
      const protocol = decodeURIComponent(one[1]).toUpperCase();
      const { data, error } = await db.from('maintenance_orders').select('payload').eq('protocol', protocol).maybeSingle();
      if (error) throw error;
      return data ? res.json({ order: data.payload }) : res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
    }

    if (path === '/orders' && req.method === 'POST') {
      const b = req.body || {};
      const discipline = b.discipline === 'equipamento_medico' ? 'equipamento_medico' : 'predial';
      const unit = clean(b.unit, 160), sectorLocation = clean(b.sectorLocation, 160), requesterName = clean(b.requesterName, 140), title = clean(b.title, 180), description = clean(b.description, 3000);
      const allowed = ['Baixa', 'Normal', 'Alta', 'Emergência'];
      const priority = allowed.includes(b.priority) ? b.priority : 'Normal';
      if (!unit || !sectorLocation || !requesterName || !title || !description) return res.status(400).json({ error: 'Preencha os campos obrigatórios: unidade, localização, solicitante, título resumido e descrição.' });
      if (discipline === 'predial' && !clean(b.buildingSpecialty, 120)) return res.status(400).json({ error: 'Selecione a especialidade da manutenção predial.' });
      if (discipline === 'equipamento_medico' && (!clean(b.equipmentName, 160) || !clean(b.serviceType, 120))) return res.status(400).json({ error: 'Informe o equipamento médico e o tipo de serviço técnico solicitado.' });
      const all = await orders();
      const p = dateParts();
      const year = p.year || String(new Date().getFullYear());
      const sequence = all.reduce((max, order) => Math.max(max, Number(order.protocol?.match(new RegExp(`^OS-${year}-(\\d+)$`))?.[1] || 0)), 0) + 1;
      const protocol = `OS-${year}-${String(sequence).padStart(4, '0')}`;
      const now = stamp();
      const order: Record<string, any> = {
        protocol, createdAt: now, updatedAt: now, slaTarget: sla(priority), status: 'Recebida', discipline,
        unit, sectorLocation, requesterName, requesterContact: clean(b.requesterContact, 120), localSupervisor: clean(b.localSupervisor, 140),
        buildingSpecialty: discipline === 'predial' ? clean(b.buildingSpecialty, 120) : undefined,
        interventionType: discipline === 'predial' ? clean(b.interventionType, 120) : undefined,
        operationalImpact: discipline === 'predial' ? clean(b.operationalImpact, 160) : undefined,
        referencePoint: discipline === 'predial' ? clean(b.referencePoint, 240) : undefined,
        equipmentCategory: discipline === 'equipamento_medico' ? clean(b.equipmentCategory, 120) : undefined,
        equipmentName: discipline === 'equipamento_medico' ? clean(b.equipmentName, 160) : undefined,
        serviceType: discipline === 'equipamento_medico' ? clean(b.serviceType, 120) : undefined,
        manufacturer: discipline === 'equipamento_medico' ? clean(b.manufacturer, 120) : undefined,
        model: discipline === 'equipamento_medico' ? clean(b.model, 120) : undefined,
        serialNumber: discipline === 'equipamento_medico' ? clean(b.serialNumber, 120) : undefined,
        assetTag: discipline === 'equipamento_medico' ? clean(b.assetTag, 120) : undefined,
        equipmentCondition: discipline === 'equipamento_medico' ? clean(b.equipmentCondition, 160) : undefined,
        hasBackupUnit: discipline === 'equipamento_medico' ? clean(b.hasBackupUnit, 40) : undefined,
        priority, title, description, accessNotes: clean(b.accessNotes, 300), assignedTechnician: 'Aguardando designação',
        timeline: [{ id: `evt-${crypto.randomUUID()}`, at: now, status: 'Recebida', actor: requesterName, note: `Solicitação aberta via Central de Manutenção (${discipline === 'predial' ? 'Manutenção Predial' : 'Equipamentos Médicos'}).` }],
      };
      const { error } = await db.from('maintenance_orders').insert({ protocol, payload: order });
      if (error) throw error;
      return res.status(201).json({ order });
    }

    const staffProfile = await authorize(req);
    if (
      path.startsWith('/admin/') ||
      path.endsWith('/progress') ||
      (req.method === 'DELETE' && path.startsWith('/orders/')) ||
      path === '/cis' ||
      path.startsWith('/cis/')
    ) {
      if (!staffProfile) return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });
      if (path === '/cis' && req.method === 'GET') {
        const cis = await listCis();
        return res.json({ cis });
      }
      if (path === '/cis' && req.method === 'POST') {
        const rawData = req.body?.data;
        if (!rawData || typeof rawData !== 'object') return res.status(400).json({ error: 'Dados da C.I. inválidos.' });
        const numeroCI = clean((rawData as Record<string, unknown>).numeroCI, 60);
        if (!numeroCI) return res.status(400).json({ error: 'Informe o número da C.I.' });
        const id = clean(req.body?.id, 80) || `${Date.now()}`;
        const savedAt = clean(req.body?.savedAt, 60) || new Date().toISOString();
        const entry = { id, savedAt, savedBy: staffProfile.email, data: { ...(rawData as Record<string, unknown>), numeroCI } };
        const cis = await upsertCi(entry);
        return res.status(201).json({ item: entry, cis });
      }
      const ciOne = path.match(/^\/cis\/([^/]+)$/);
      if (ciOne && req.method === 'PATCH') {
        const id = decodeURIComponent(ciOne[1]);
        const item = await patchCi(id, {
          idEciga: typeof req.body?.idEciga === 'string' ? clean(req.body.idEciga, 120) : undefined,
          data: req.body?.data && typeof req.body.data === 'object' ? (req.body.data as Record<string, any>) : undefined,
          savedBy: staffProfile.email,
        });
        return item ? res.json({ item }) : res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
      }
      if (path === '/cis' && req.method === 'DELETE') {
        await clearCis();
        return res.json({ deleted: true, cis: [] });
      }
      if (ciOne && req.method === 'DELETE') {
        const id = decodeURIComponent(ciOne[1]);
        const cis = await deleteCi(id);
        return res.json({ deleted: true, id, cis });
      }
      if (path === '/admin/me' && req.method === 'GET') return res.json({ authorized: true, ...staffProfile });
      if (path === '/admin/staff' && req.method === 'GET') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode gerenciar a equipe.' });
        const { data, error } = await db.from('maintenance_staff').select('*').order('added_at');
        if (error) throw error;
        const staff = data || [];
        if (!staff.some((s) => s.email.toLowerCase() === masterEmail)) staff.unshift({ email: masterEmail, name: 'Usuário Master · Almoxarifado e Manutenção', role: 'master', active: true, added_at: new Date().toISOString() });
        return res.json({ staff: staff.map((s) => ({ email: s.email, name: s.name, role: s.role, active: s.active, addedAt: s.added_at })) });
      }
      if (path === '/admin/staff' && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode adicionar membros.' });
        const email = clean(req.body?.email, 160).toLowerCase();
        const name = clean(req.body?.name, 120) || email.split('@')[0];
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Informe um e-mail válido.' });
        const { error } = await db.from('maintenance_staff').upsert({ email, name, role: 'technician', active: true }, { onConflict: 'email' });
        if (error) throw error;
        const { data } = await db.from('maintenance_staff').select('*').order('added_at');
        return res.status(201).json({ staff: data || [] });
      }
      const remove = path.match(/^\/admin\/staff\/([^/]+)$/);
      if (remove && req.method === 'DELETE') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode remover membros.' });
        const email = decodeURIComponent(remove[1]).toLowerCase();
        if (email === masterEmail) return res.status(400).json({ error: 'O usuário master não pode ser removido.' });
        const { error } = await db.from('maintenance_staff').delete().eq('email', email);
        if (error) throw error;
        const { data } = await db.from('maintenance_staff').select('*').order('added_at');
        return res.json({ staff: data || [] });
      }
      const progress = path.match(/^\/orders\/([^/]+)\/progress$/);
      if (progress && req.method === 'PATCH') {
        const protocol = decodeURIComponent(progress[1]).toUpperCase();
        const statuses = ['Recebida', 'Em Triagem', 'Em Execução', 'Aguardando Peça', 'Concluída'];
        const status = clean(req.body?.status, 40);
        if (!statuses.includes(status)) return res.status(400).json({ error: 'Status de atendimento inválido.' });
        const { data, error } = await db.from('maintenance_orders').select('payload').eq('protocol', protocol).maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        const order = data.payload as Record<string, any>;
        const now = stamp();
        const actorBase = clean(req.body?.actor, 80) || staffProfile.name;
        const actor = actorBase.toLowerCase().includes(staffProfile.email) ? actorBase : `${actorBase} (${staffProfile.email})`;
        order.status = status; order.updatedAt = now;
        order.assignedTechnician = clean(req.body?.assignedTechnician, 120) || order.assignedTechnician;
        order.timeline.push({ id: `evt-${crypto.randomUUID()}`, at: now, status, actor, note: clean(req.body?.note, 500) || `Status atualizado para "${status}".` });
        const { error: updateError } = await db.from('maintenance_orders').update({ payload: order }).eq('protocol', protocol);
        if (updateError) throw updateError;
        return res.json({ order });
      }
      const removeOrder = path.match(/^\/orders\/([^/]+)$/);
      if (removeOrder && req.method === 'DELETE') {
        const protocol = decodeURIComponent(removeOrder[1]).toUpperCase();
        const reason = clean(req.body?.reason, 500);
        if (reason.length < 5) {
          return res.status(400).json({ error: 'Informe o motivo da exclusão (mínimo 5 caracteres).' });
        }
        const { data, error } = await db.from('maintenance_orders').select('protocol').eq('protocol', protocol).maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        const { error: delError } = await db.from('maintenance_orders').delete().eq('protocol', protocol);
        if (delError) throw delError;
        return res.json({ deleted: true, protocol, reason, deletedBy: staffProfile.email });
      }
    }
    return res.status(404).json({ error: 'Rota não encontrada.' });
  } catch (error) {
    console.error('[vercel-api] request failed', error);
    return res.status(500).json({ error: 'Falha ao processar a solicitação.' });
  }
}
