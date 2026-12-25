import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import {
  cleanText as clean,
  createRateLimiter,
  isLogicallyDeleted,
  isValidProtocol,
  nextProtocol,
  publicOrderView,
  sanitizeOrderPhotos,
  slaTarget as sla,
  validatePdfUpload,
} from '../lib/domain.js';
import { uploadPdfToGoogleDrive } from '../lib/googleDrive.js';

// API única do portal (Fases 2+3): todas as rotas vivem neste catch-all.
// Fluxos públicos mínimos: nova solicitação (POST /orders), consulta de
// status por protocolo (GET /orders/:protocol, visão pública reduzida),
// contagens abertas (GET /orders/public-summary) e upload do PDF da OS
// recém-aberta (POST /drive/upload, tipo 'os'). Todo o resto exige staff.
// Exclusões são sempre lógicas (payload.deletedAt/deletedBy/deletionReason);
// nenhum registro é apagado fisicamente.

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || '').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;

// Rate limit em memória por IP (por instância serverless; ver README).
const orderCreateLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 60 * 1000 });
const driveUploadLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 60 * 1000 });

function clientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded || '')
    .split(',')[0]
    .trim();
  if (first) return first;
  const realIp = req.headers['x-real-ip'];
  const real = (Array.isArray(realIp) ? realIp[0] : realIp || '').trim();
  return real || req.socket?.remoteAddress || 'desconhecido';
}

const dateParts = (date = new Date()) => new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
}).formatToParts(date).reduce<Record<string, string>>((out, part) => { out[part.type] = part.value; return out; }, {});
const stamp = () => { const p = dateParts(); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };

const ORDER_STATUSES = ['Recebida', 'Em Triagem', 'Em Execução', 'Aguardando Peça', 'Concluída'];
const PRIORITY_LEVELS = ['Baixa', 'Normal', 'Alta', 'Emergência'];

/** Auditoria server-side; tolerante à tabela maintenance_audit ausente. */
async function audit(
  action: string,
  actor: string,
  entity: string,
  entityId: string,
  detail: Record<string, any> = {}
): Promise<void> {
  try {
    const { error } = await db!.from('maintenance_audit').insert({
      action,
      actor,
      entity,
      entity_id: entityId,
      detail,
    });
    if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
      console.error('[audit] insert failed', error);
    }
  } catch (error) {
    console.error('[audit] insert failed', error);
  }
}

const PAGE_SIZE = 1000;

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>
): Promise<{ data: T[]; error: any }> {
  const results: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: results, error };
    const batch = data || [];
    results.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return { data: results, error: null };
}

/** OS ativas (sem as excluídas logicamente e sem o fallback de C.I.s). */
async function orders() {
  const { data, error } = await fetchAllRows<{ protocol: string; payload: Record<string, any> }>(
    (from, to) =>
      db!
        .from('maintenance_orders')
        .select('protocol, payload')
        .not('protocol', 'like', 'CI-HIST-%')
        .order('created_at', { ascending: false })
        .range(from, to)
  );
  if (error) throw error;
  return data
    .filter((row) => !String(row.protocol || '').startsWith('CI-HIST-') && Boolean(row.payload?.protocol))
    .map((row) => row.payload as Record<string, any>)
    .filter((order) => !isLogicallyDeleted(order));
}

/** Todos os protocolos já usados (incl. excluídos), p/ nunca reusar número. */
async function allProtocols(): Promise<string[]> {
  const { data, error } = await fetchAllRows<{ protocol: string }>((from, to) =>
    db!
      .from('maintenance_orders')
      .select('protocol')
      .not('protocol', 'like', 'CI-HIST-%')
      .order('protocol', { ascending: true })
      .range(from, to)
  );
  if (error) throw error;
  return data.map((row) => String(row.protocol || ''));
}

async function findOrder(protocol: string): Promise<Record<string, any> | null> {
  const { data, error } = await db!
    .from('maintenance_orders')
    .select('payload')
    .eq('protocol', protocol)
    .maybeSingle();
  if (error) throw error;
  return data ? (data.payload as Record<string, any>) : null;
}

const CI_PREFIX = 'CI-HIST-';

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || /maintenance_cis/i.test(error.message || '');
}

/**
 * C.I.s incluindo excluídas logicamente (uso interno). Leitura prefere
 * maintenance_cis; o fallback CI-HIST em maintenance_orders só é lido
 * quando a tabela ainda não existe. Escrita nova prefere maintenance_cis.
 */
async function listCisRaw(): Promise<Record<string, any>[]> {
  const primary = await fetchAllRows<{ payload: Record<string, any> }>((from, to) =>
    db!.from('maintenance_cis').select('payload').order('saved_at', { ascending: false }).range(from, to)
  );
  if (!primary.error) {
    return primary.data.map((row) => row.payload as Record<string, any>);
  }
  if (!isMissingTableError(primary.error)) throw primary.error;

  const fallback = await fetchAllRows<{ payload: Record<string, any> }>((from, to) =>
    db!
      .from('maintenance_orders')
      .select('payload')
      .like('protocol', `${CI_PREFIX}%`)
      .order('created_at', { ascending: false })
      .range(from, to)
  );
  if (fallback.error) throw fallback.error;
  return fallback.data
    .map((row) => row.payload as Record<string, any>)
    .sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
}

async function listCis(): Promise<Record<string, any>[]> {
  return (await listCisRaw()).filter((item) => !isLogicallyDeleted(item));
}

/** Persiste uma C.I. existente no caminho onde ela vive (primário ou fallback). */
async function persistCi(entry: Record<string, any>): Promise<void> {
  const primary = await db!
    .from('maintenance_cis')
    .update({ payload: entry, numero_ci: entry.data?.numeroCI || '' })
    .eq('id', entry.id)
    .select('id');
  if (!primary.error && Array.isArray(primary.data) && primary.data.length > 0) return;
  if (primary.error && !isMissingTableError(primary.error)) throw primary.error;

  const fb = await db!
    .from('maintenance_orders')
    .update({ payload: entry })
    .eq('protocol', `${CI_PREFIX}${entry.id}`)
    .select('protocol');
  if (fb.error) throw fb.error;
  if (!Array.isArray(fb.data) || fb.data.length === 0) {
    // Não existia em nenhum caminho: grava no primário (ou fallback sem tabela).
    const insert = await db!.from('maintenance_cis').upsert(
      { id: entry.id, numero_ci: entry.data?.numeroCI || '', saved_at: entry.savedAt, payload: entry },
      { onConflict: 'id' }
    );
    if (!insert.error) return;
    if (!isMissingTableError(insert.error)) throw insert.error;
    const fbInsert = await db!.from('maintenance_orders').upsert(
      { protocol: `${CI_PREFIX}${entry.id}`, payload: entry },
      { onConflict: 'protocol' }
    );
    if (fbInsert.error) throw fbInsert.error;
  }
}

async function upsertCi(entry: Record<string, any>, actorEmail: string): Promise<Record<string, any>[]> {
  const existing = await listCis();
  const normalizedNum = String(entry.data?.numeroCI || '').trim().toLowerCase();
  const duplicates = existing.filter(
    (item) => item.id !== entry.id && String(item.data?.numeroCI || '').trim().toLowerCase() === normalizedNum
  );

  const cleanEntry = { ...entry };
  delete cleanEntry.deletedAt;
  delete cleanEntry.deletedBy;
  delete cleanEntry.deletionReason;

  const primary = await db!.from('maintenance_cis').upsert(
    { id: cleanEntry.id, numero_ci: cleanEntry.data?.numeroCI || '', saved_at: cleanEntry.savedAt, payload: cleanEntry },
    { onConflict: 'id' }
  );
  if (primary.error) {
    if (!isMissingTableError(primary.error)) throw primary.error;
    const fb = await db!.from('maintenance_orders').upsert(
      { protocol: `${CI_PREFIX}${cleanEntry.id}`, payload: cleanEntry },
      { onConflict: 'protocol' }
    );
    if (fb.error) throw fb.error;
  }

  // Duplicadas pelo mesmo numeroCI: exclusão lógica (nunca delete físico).
  for (const dup of duplicates) {
    await persistCi({
      ...dup,
      deletedAt: new Date().toISOString(),
      deletedBy: actorEmail,
      deletionReason: 'Substituída por nova versão com o mesmo número de C.I.',
    });
  }
  return await listCis();
}

async function patchCi(id: string, patch: { idEciga?: string; data?: Record<string, any>; savedBy?: string }): Promise<Record<string, any> | null> {
  const existing = await listCis();
  // Aceita id OU numeroCI (comportamento da antiga rota api/cis/[id].ts).
  const current = existing.find((item) => item.id === id || item.data?.numeroCI === id);
  if (!current) return null;

  const nextData = patch.data ? { ...patch.data } : { ...(current.data || {}) };
  if (typeof patch.idEciga === 'string') {
    nextData.idEciga = patch.idEciga;
  }
  const updated = { ...current, savedBy: patch.savedBy || current.savedBy, data: nextData };
  await persistCi(updated);
  return updated;
}

async function deleteCiLogical(
  id: string,
  actorEmail: string,
  reason: string
): Promise<Record<string, any>[] | null> {
  const existing = await listCis();
  const current = existing.find((item) => item.id === id || item.data?.numeroCI === id);
  if (!current) return null;
  await persistCi({
    ...current,
    deletedAt: new Date().toISOString(),
    deletedBy: actorEmail,
    ...(reason ? { deletionReason: reason } : {}),
  });
  return await listCis();
}

interface StaffProfile {
  uid: string;
  email: string;
  name: string;
  role: 'master' | 'technician';
  isMaster: boolean;
}

type AuthResult =
  | { profile: StaffProfile; status?: undefined; error?: undefined }
  | { profile: null; status: number; error: string };

async function authorize(req: VercelRequest): Promise<AuthResult> {
  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { profile: null, status: 401, error: 'Autenticação obrigatória.' };
  const { data, error } = await authClient!.auth.getUser(token);
  if (error || !data.user) {
    return { profile: null, status: 401, error: 'Sessão expirada ou inválida. Faça login novamente.' };
  }
  const email = String(data.user.email || '').trim().toLowerCase();
  if (!email) return { profile: null, status: 403, error: 'Conta sem e-mail identificado.' };
  const { data: member, error: memberError } = await db!
    .from('maintenance_staff')
    .select('*')
    .eq('email', email)
    .maybeSingle();
  if (memberError) throw memberError;
  const isMaster = email === masterEmail;
  if (!isMaster && (!member?.active || !data.user.email_confirmed_at)) {
    return {
      profile: null,
      status: 403,
      error: 'Este e-mail não está autorizado na equipe de manutenção ou ainda não foi verificado.',
    };
  }
  return {
    profile: {
      uid: data.user.id,
      email,
      name: member?.name || String(data.user.user_metadata?.full_name || email.split('@')[0]),
      role: isMaster ? 'master' : 'technician',
      isMaster,
    },
  };
}

async function staffList() {
  const { data, error } = await db!
    .from('maintenance_staff')
    .select('email,name,role,active,added_at')
    .order('added_at');
  if (error) throw error;
  const staff = data || [];
  if (masterEmail && !staff.some((s) => s.email.toLowerCase() === masterEmail)) {
    staff.unshift({
      email: masterEmail,
      name: 'Usuário Master · Almoxarifado e Manutenção',
      role: 'master',
      active: true,
      added_at: new Date().toISOString(),
    });
  }
  return staff.map((s) => ({
    email: s.email,
    name: s.name,
    role: s.role,
    active: s.active,
    addedAt: s.added_at,
  }));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!db || !authClient) return res.status(503).json({ error: 'Configure SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY na Vercel.' });
  try {
    const path = new URL(req.url || '/', 'https://vercel.invalid').pathname.replace(/^\/api/, '') || '/';
    if (path === '/health' && req.method === 'GET') return res.json({ ok: true });

    // "Limpar tudo" das C.I.s foi removido: exclusões são lógicas e individuais.
    if (path === '/cis' && req.method === 'DELETE') {
      return res.status(405).json({ error: 'Método não permitido. Exclua as C.I.s individualmente.' });
    }

    // Contagens públicas (sem lista) para os cards da nova solicitação.
    if (path === '/orders/public-summary' && req.method === 'GET') {
      const open = (await orders()).filter((o) => o.status !== 'Concluída');
      return res.json({
        predialOpen: open.filter((o) => o.discipline === 'predial').length,
        medicoOpen: open.filter((o) => o.discipline === 'equipamento_medico').length,
        totalOpen: open.length,
      });
    }

    // Lista completa: somente staff autenticado.
    if (path === '/orders' && req.method === 'GET') {
      const auth = await authorize(req);
      if (!auth.profile) return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });
      const q = clean(req.query.q, 120).toLowerCase();
      const status = clean(req.query.status, 40);
      const discipline = clean(req.query.discipline, 40);
      let list = await orders();
      if (status && status !== 'all') list = list.filter((o) => o.status === status);
      if (discipline && discipline !== 'all') list = list.filter((o) => o.discipline === discipline);
      if (q) list = list.filter((o) => [o.protocol, o.unit, o.sectorLocation, o.requesterName, o.title, o.equipmentName, o.assetTag, o.serialNumber, o.manufacturer, o.model, o.buildingSpecialty].some((v) => String(v || '').toLowerCase().includes(q)));
      return res.json({ orders: list });
    }

    // Consulta por protocolo: pública mínima; staff autenticado vê completa.
    const one = path.match(/^\/orders\/([^/]+)$/);
    if (one && req.method === 'GET') {
      const protocol = decodeURIComponent(one[1]).trim().toUpperCase();
      if (!isValidProtocol(protocol)) {
        return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
      }
      const order = await findOrder(protocol);
      if (!order) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
      const auth = await authorize(req);
      if (auth.profile) return res.json({ order });
      if (isLogicallyDeleted(order)) {
        return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
      }
      return res.json({ order: publicOrderView(order) });
    }

    // Nova solicitação pública, com rate limit e numeração à prova de corrida.
    if (path === '/orders' && req.method === 'POST') {
      if (!orderCreateLimiter.check(clientIp(req))) {
        return res.status(429).json({ error: 'Muitas solicitações enviadas deste endereço. Aguarde alguns minutos e tente novamente.' });
      }
      const b = req.body || {};
      const discipline = b.discipline === 'equipamento_medico' ? 'equipamento_medico' : 'predial';
      const unit = clean(b.unit, 160), sectorLocation = clean(b.sectorLocation, 160), requesterName = clean(b.requesterName, 140), title = clean(b.title, 180), description = clean(b.description, 3000);
      const allowed = ['Baixa', 'Normal', 'Alta', 'Emergência'];
      const priority = allowed.includes(b.priority) ? b.priority : 'Normal';
      if (!unit || !sectorLocation || !requesterName || !title || !description) return res.status(400).json({ error: 'Preencha os campos obrigatórios: unidade, localização, solicitante, título resumido e descrição.' });
      if (discipline === 'predial' && !clean(b.buildingSpecialty, 120)) return res.status(400).json({ error: 'Selecione a especialidade da manutenção predial.' });
      if (discipline === 'equipamento_medico' && (!clean(b.equipmentName, 160) || !clean(b.serviceType, 120))) return res.status(400).json({ error: 'Informe o equipamento médico e o tipo de serviço técnico solicitado.' });
      const year = Number(dateParts().year || new Date().getFullYear());
      const now = stamp();
      const baseOrder: Record<string, any> = {
        createdAt: now, updatedAt: now, slaTarget: sla(priority), status: 'Recebida', discipline,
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
        priority, title, description, accessNotes: clean(b.accessNotes, 300),
        photos: sanitizeOrderPhotos(b.photos),
        assignedTechnician: 'Aguardando designação',
        timeline: [{ id: `evt-${crypto.randomUUID()}`, at: now, status: 'Recebida', actor: requesterName, note: `Solicitação aberta via Central de Manutenção (${discipline === 'predial' ? 'Manutenção Predial' : 'Equipamentos Médicos'}).` }],
      };
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const protocol = nextProtocol(await allProtocols(), year);
        const order = { protocol, ...baseOrder };
        const { error } = await db.from('maintenance_orders').insert({ protocol, payload: order });
        if (!error) {
          await audit('order_created', 'publico', 'order', protocol, { discipline, priority, unit });
          return res.status(201).json({ order });
        }
        if (error.code !== '23505') throw error;
        // Conflito de protocolo (corrida): recalcula e tenta de novo.
      }
      return res.status(409).json({ error: 'Não foi possível gerar um protocolo único no momento. Tente novamente.' });
    }

    // Upload de PDF ao Drive: OS pública vinculada ao protocolo; C.I. só staff.
    if (path === '/drive/upload' && req.method === 'POST') {
      if (!driveUploadLimiter.check(clientIp(req))) {
        return res.status(429).json({ error: 'Muitos envios de PDF deste endereço. Aguarde alguns minutos e tente novamente.' });
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
      const pdfBase64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64 : '';
      const documentType = body.documentType === 'os' ? 'os' : 'ci';
      const numeroCI = clean(body.numeroCI, 60);
      const protocol = clean(body.protocol, 40).toUpperCase();
      const unit = clean(body.unit, 160);

      const validation = validatePdfUpload({ fileName, pdfBase64 });
      if (!validation.ok) return res.status(400).json({ error: validation.error });

      let actor = 'publico';
      if (documentType === 'os') {
        if (!isValidProtocol(protocol)) {
          return res.status(400).json({ error: 'Informe um protocolo válido para enviar o PDF da Ordem de Serviço.' });
        }
        if (!fileName.toUpperCase().includes(protocol)) {
          return res.status(400).json({ error: 'O nome do arquivo deve conter o protocolo da Ordem de Serviço.' });
        }
        const order = await findOrder(protocol);
        if (!order || isLogicallyDeleted(order)) {
          return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        }
      } else {
        const auth = await authorize(req);
        if (!auth.profile) {
          return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });
        }
        if (!numeroCI) return res.status(400).json({ error: 'Informe o número da C.I.' });
        actor = auth.profile.email;
      }

      try {
        const result = await uploadPdfToGoogleDrive({
          fileName,
          pdfBase64,
          documentType,
          numeroCI,
          protocol,
          unit,
        });
        await audit('pdf_uploaded', actor, documentType, protocol || numeroCI, {
          fileName: result.fileName,
          fileId: result.fileId,
        });
        return res.status(200).json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao enviar PDF para o Google Drive.';
        return res.status(502).json({ error: message });
      }
    }

    // Daqui em diante: somente staff autenticado.
    const auth = await authorize(req);
    const staffProfile = auth.profile;
    if (
      path.startsWith('/admin/') ||
      path.endsWith('/progress') ||
      (req.method === 'DELETE' && path.startsWith('/orders/')) ||
      path === '/cis' ||
      path.startsWith('/cis/')
    ) {
      if (!staffProfile) {
        if (path === '/admin/me') return res.status(auth.status).json({ error: auth.error });
        return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });
      }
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
        const cis = await upsertCi(entry, staffProfile.email);
        await audit('ci_saved', staffProfile.email, 'ci', numeroCI, { id });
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
        if (!item) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        await audit('ci_saved', staffProfile.email, 'ci', clean(item.data?.numeroCI, 60) || id, { id: item.id });
        return res.json({ item });
      }
      if (ciOne && req.method === 'DELETE') {
        const id = decodeURIComponent(ciOne[1]);
        const reason = clean(req.body?.reason, 500);
        const cis = await deleteCiLogical(id, staffProfile.email, reason);
        if (!cis) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        await audit('ci_deleted', staffProfile.email, 'ci', id, reason ? { reason } : {});
        return res.json({ deleted: true, id, cis });
      }
      if (path === '/admin/me' && req.method === 'GET') return res.json({ authorized: true, ...staffProfile });
      if (path === '/admin/audit' && req.method === 'GET') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode consultar a auditoria.' });
        const { data, error } = await db
          .from('maintenance_audit')
          .select('id,created_at,action,actor,entity,entity_id,detail')
          .order('created_at', { ascending: false })
          .limit(100);
        if (error) {
          if (error.code === 'PGRST205' || error.code === '42P01') {
            return res.json({ logs: [], tableMissing: true });
          }
          throw error;
        }
        return res.json({ logs: data || [], tableMissing: false });
      }
      if (path === '/admin/deleted' && req.method === 'GET') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode visualizar registros excluídos.' });
        const { data: orderRows, error: ordErr } = await fetchAllRows<{ protocol: string; payload: Record<string, any> }>(
          (from, to) =>
            db!
              .from('maintenance_orders')
              .select('protocol, payload')
              .not('protocol', 'like', 'CI-HIST-%')
              .order('created_at', { ascending: false })
              .range(from, to)
        );
        if (ordErr) throw ordErr;
        const deletedOrders = orderRows
          .filter((row) => !String(row.protocol || '').startsWith('CI-HIST-') && Boolean(row.payload?.protocol))
          .map((row) => row.payload as Record<string, any>)
          .filter((o) => isLogicallyDeleted(o));
        const deletedCis = (await listCisRaw()).filter((ci) => isLogicallyDeleted(ci));
        return res.json({ orders: deletedOrders, cis: deletedCis });
      }
      const restoreOrder = path.match(/^\/admin\/orders\/([^/]+)\/restore$/);
      if (restoreOrder && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode restaurar ordens.' });
        const protocol = decodeURIComponent(restoreOrder[1]).trim().toUpperCase();
        const order = isValidProtocol(protocol) ? await findOrder(protocol) : null;
        if (!order) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        if (!isLogicallyDeleted(order)) return res.json({ order });
        const now = stamp();
        delete order.deletedAt;
        delete order.deletedBy;
        delete order.deletionReason;
        order.updatedAt = now;
        order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
        order.timeline.push({
          id: `evt-${crypto.randomUUID()}`,
          at: now,
          status: ORDER_STATUSES.includes(order.status) ? order.status : 'Recebida',
          actor: `${staffProfile.name} (${staffProfile.email})`,
          note: 'OS restaurada pelo Usuário Master.',
        });
        const { error: updateError } = await db.from('maintenance_orders').update({ payload: order }).eq('protocol', protocol);
        if (updateError) throw updateError;
        await audit('order_restored', staffProfile.email, 'order', protocol, {});
        return res.json({ order });
      }
      const restoreCi = path.match(/^\/admin\/cis\/([^/]+)\/restore$/);
      if (restoreCi && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode restaurar C.I.s.' });
        const id = decodeURIComponent(restoreCi[1]);
        const allCis = await listCisRaw();
        const current = allCis.find((item) => item.id === id || item.data?.numeroCI === id);
        if (!current) return res.status(404).json({ error: 'C.I. não encontrada.' });
        const restored = { ...current };
        delete restored.deletedAt;
        delete restored.deletedBy;
        delete restored.deletionReason;
        await persistCi(restored);
        await audit('ci_restored', staffProfile.email, 'ci', clean(restored.data?.numeroCI, 60) || id, { id: restored.id });
        return res.json({ item: restored });
      }
      if (path === '/admin/staff' && req.method === 'GET') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode gerenciar a equipe.' });
        return res.json({ staff: await staffList() });
      }
      if (path === '/admin/staff' && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode adicionar membros.' });
        const email = clean(req.body?.email, 160).toLowerCase();
        const name = clean(req.body?.name, 120) || email.split('@')[0];
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Informe um e-mail válido.' });
        if (email === masterEmail) return res.status(400).json({ error: 'O usuário master já possui autorização.' });
        if (password.length < 8) return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres.' });

        const { data: created, error: createError } = await db.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: name },
        });
        if (createError) {
          if (createError.message.toLowerCase().includes('already')) {
            return res.status(409).json({ error: 'Já existe uma conta Supabase com este e-mail.' });
          }
          throw createError;
        }
        const { error: staffError } = await db.from('maintenance_staff').upsert(
          { email, name, role: 'technician', active: true },
          { onConflict: 'email' }
        );
        if (staffError) {
          await db.auth.admin.deleteUser(created.user.id);
          throw staffError;
        }
        await audit('staff_added', staffProfile.email, 'staff', email, { name });
        return res.status(201).json({ staff: await staffList() });
      }
      const remove = path.match(/^\/admin\/staff\/([^/]+)$/);
      if (remove && req.method === 'DELETE') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode remover membros.' });
        const email = decodeURIComponent(remove[1]).trim().toLowerCase();
        if (!email || email === masterEmail) return res.status(400).json({ error: 'O usuário master não pode ser removido.' });
        const { error } = await db.from('maintenance_staff').delete().eq('email', email);
        if (error) throw error;
        await audit('staff_removed', staffProfile.email, 'staff', email, {});
        return res.json({ staff: await staffList() });
      }
      const progress = path.match(/^\/orders\/([^/]+)\/progress$/);
      if (progress && req.method === 'PATCH') {
        const protocol = decodeURIComponent(progress[1]).trim().toUpperCase();
        const status = clean(req.body?.status, 40);
        if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Status de atendimento inválido.' });
        const rawPriority = clean(req.body?.priority, 40);
        if (rawPriority && !PRIORITY_LEVELS.includes(rawPriority)) {
          return res.status(400).json({ error: 'Prioridade de atendimento inválida.' });
        }
        const priorityJustification = clean(req.body?.priorityJustification, 500);
        const order = isValidProtocol(protocol) ? await findOrder(protocol) : null;
        if (!order || isLogicallyDeleted(order)) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        const now = stamp();
        const actorBase = clean(req.body?.actor, 80) || staffProfile.name;
        const actor = actorBase.toLowerCase().includes(staffProfile.email) ? actorBase : `${actorBase} (${staffProfile.email})`;
        const previousStatus = order.status;
        const previousPriority = order.priority;
        const priorityChanged = Boolean(rawPriority && rawPriority !== previousPriority);
        order.status = status; order.updatedAt = now;
        if (priorityChanged) {
          order.priority = rawPriority;
          order.slaTarget = sla(rawPriority);
        }
        order.assignedTechnician = clean(req.body?.assignedTechnician, 120) || order.assignedTechnician;
        const baseNote = clean(req.body?.note, 500);
        let timelineNote = baseNote || `Status atualizado para "${status}".`;
        if (priorityChanged) {
          const priorityNote = `Prioridade alterada de "${previousPriority}" para "${rawPriority}"${priorityJustification ? `. Justificativa: ${priorityJustification}` : '.'}`;
          if (baseNote) {
            timelineNote = `${baseNote} | ${priorityNote}`;
          } else if (status !== previousStatus) {
            timelineNote = `Status atualizado para "${status}". ${priorityNote}`;
          } else {
            timelineNote = priorityNote;
          }
        }
        order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
        order.timeline.push({ id: `evt-${crypto.randomUUID()}`, at: now, status, actor, note: timelineNote });
        const { error: updateError } = await db.from('maintenance_orders').update({ payload: order }).eq('protocol', protocol);
        if (updateError) throw updateError;
        await audit('order_progress', staffProfile.email, 'order', protocol, {
          status,
          assignedTechnician: order.assignedTechnician,
          ...(priorityChanged
            ? {
                previousPriority,
                priority: order.priority,
                ...(priorityJustification ? { priorityJustification } : {}),
              }
            : {}),
        });
        return res.json({ order });
      }
      const removeOrder = path.match(/^\/orders\/([^/]+)$/);
      if (removeOrder && req.method === 'DELETE') {
        const protocol = decodeURIComponent(removeOrder[1]).trim().toUpperCase();
        const reason = clean(req.body?.reason, 500);
        if (reason.length < 5) {
          return res.status(400).json({ error: 'Informe o motivo da exclusão (mínimo 5 caracteres).' });
        }
        const order = isValidProtocol(protocol) ? await findOrder(protocol) : null;
        if (!order || isLogicallyDeleted(order)) return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        const now = stamp();
        const deletedAt = new Date().toISOString();
        order.deletedAt = deletedAt;
        order.deletedBy = staffProfile.email;
        order.deletionReason = reason;
        order.updatedAt = now;
        order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
        order.timeline.push({
          id: `evt-${crypto.randomUUID()}`,
          at: now,
          status: ORDER_STATUSES.includes(order.status) ? order.status : 'Recebida',
          actor: `${staffProfile.name} (${staffProfile.email})`,
          note: `OS excluída logicamente: ${reason}`,
        });
        const { error: updateError } = await db.from('maintenance_orders').update({ payload: order }).eq('protocol', protocol);
        if (updateError) throw updateError;
        await audit('order_deleted', staffProfile.email, 'order', protocol, { reason });
        return res.json({ deleted: true, protocol, reason, deletedBy: staffProfile.email, deletedAt });
      }
    }
    return res.status(404).json({ error: 'Rota não encontrada.' });
  } catch (error) {
    console.error('[vercel-api] request failed', error);
    return res.status(500).json({ error: 'Falha ao processar a solicitação.' });
  }
}
