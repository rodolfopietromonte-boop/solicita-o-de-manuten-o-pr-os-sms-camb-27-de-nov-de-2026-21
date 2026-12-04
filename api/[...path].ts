import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import {
  buildGoogleOAuthUrl,
  exchangeCodeForTokens,
  getDriveStatusSummary,
  uploadCIPdfToGoogleDrive,
  type DriveStoredConfig,
} from '../lib/googleDrive';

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
  const { data, error } = await db!.from('maintenance_orders').select('payload').order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((row) => row.payload as Record<string, any>);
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

const oauthStateSecret = serviceKey || process.env.GOOGLE_CLIENT_SECRET || 'cambe-drive-oauth';
function signOAuthState(email: string) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 10 * 60 * 1000 }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', oauthStateSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function verifyOAuthState(state: string) {
  const [payload, sig] = state.split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', oauthStateSecret).update(payload).digest('base64url');
  if (sig !== expected) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp?: number };
    return Boolean(parsed.exp && parsed.exp > Date.now());
  } catch { return false; }
}
function requestOrigin(req: VercelRequest) {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  return `${proto}://${host}`;
}
async function readDriveConfig(): Promise<DriveStoredConfig | null> {
  const { data, error } = await db!.from('app_integrations').select('config').eq('key', 'google_drive').maybeSingle();
  if (error) throw error;
  return (data?.config as DriveStoredConfig) || null;
}
async function writeDriveConfig(config: DriveStoredConfig | null) {
  if (!config) {
    const { error } = await db!.from('app_integrations').delete().eq('key', 'google_drive');
    if (error) throw error;
    return;
  }
  const { error } = await db!.from('app_integrations').upsert({ key: 'google_drive', config, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}
function mapCIRow(row: Record<string, any>) {
  return {
    id: row.id,
    savedAt: row.saved_at,
    createdBy: row.created_by || undefined,
    pdfFileName: row.pdf_file_name || undefined,
    driveFileId: row.drive_file_id || undefined,
    driveWebViewLink: row.drive_web_view_link || undefined,
    driveStatus: row.drive_status || 'pending',
    driveError: row.drive_error || undefined,
    driveSyncedAt: row.drive_synced_at || undefined,
    data: row.payload,
  };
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
    if (path.startsWith('/admin/') || path.endsWith('/progress')) {
      if (!staffProfile) return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });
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
    }

    if (path === '/drive/oauth/callback' && req.method === 'GET') {
      const code = clean(req.query.code, 1000);
      const state = clean(req.query.state, 1000);
      if (!code || !state || !verifyOAuthState(state)) {
        return res.status(400).send('<h2>Autorização inválida ou expirada.</h2><p>Feche esta janela e tente novamente no sistema.</p>');
      }
      const redirectUri = `${requestOrigin(req)}/api/drive/oauth/callback`;
      const tokens = await exchangeCodeForTokens(code, redirectUri);
      if (tokens.connectedEmail?.toLowerCase() !== 'rodolfopietromonte@gmail.com') {
        return res.status(403).send('<h2>Conta Google incorreta</h2><p>Conecte o Google Drive usando rodolfopietromonte@gmail.com.</p>');
      }
      const current = (await readDriveConfig()) || {};
      const refreshToken = tokens.refreshToken || current.refreshToken;
      if (!refreshToken) {
        return res.status(400).send('<h2>Nenhum refresh token retornado pelo Google.</h2><p>Remova o acesso anterior na conta Google e tente novamente.</p>');
      }
      await writeDriveConfig({
        ...current,
        mode: 'oauth',
        refreshToken,
        connectedEmail: tokens.connectedEmail || current.connectedEmail,
        updatedAt: new Date().toISOString(),
      });
      return res.send(`<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:32px;text-align:center;">
        <h2 style="color:#146C2E;">Google Drive conectado com sucesso!</h2>
        <p>Conta conectada: <strong>${tokens.connectedEmail || 'rodolfopietromonte@gmail.com'}</strong></p>
        <p>Você já pode fechar esta janela.</p>
        <script>if(window.opener){window.opener.postMessage({type:'google-drive-connected',email:${JSON.stringify(tokens.connectedEmail || '')}},'*');setTimeout(()=>window.close(),1200);}</script>
      </body></html>`);
    }

    if (path.startsWith('/cis') || path.startsWith('/drive/')) {
      if (!staffProfile) return res.status(401).json({ error: 'Sessão inválida ou conta sem autorização para a equipe de manutenção.' });

      if (path === '/cis' && req.method === 'GET') {
        const { data, error } = await db.from('ci_documents').select('*').order('saved_at', { ascending: false }).limit(200);
        if (error) throw error;
        const driveConfig = await readDriveConfig();
        return res.json({ items: (data || []).map(mapCIRow), driveStatus: getDriveStatusSummary(driveConfig) });
      }

      if (path === '/cis' && req.method === 'POST') {
        const ciData = req.body?.data as Record<string, any> | undefined;
        if (!ciData || typeof ciData !== 'object' || !ciData.numeroCI) {
          return res.status(400).json({ error: 'Dados da C.I. inválidos.' });
        }
        const pdfBase64 = clean(req.body?.pdfBase64, 15_000_000);
        const fileName = clean(req.body?.fileName, 200) || `CI_${String(ciData.numeroCI).replace(/[^\w-]+/g, '_')}.pdf`;
        const { data: existing } = await db.from('ci_documents').select('*').eq('numero_ci', String(ciData.numeroCI)).maybeSingle();
        const id = existing?.id || clean(req.body?.id, 80) || `${Date.now()}`;
        const nowIso = new Date().toISOString();

        const row: Record<string, any> = {
          id,
          numero_ci: String(ciData.numeroCI),
          saved_at: nowIso,
          created_by: staffProfile.email,
          pdf_file_name: fileName,
          drive_file_id: existing?.drive_file_id || null,
          drive_web_view_link: existing?.drive_web_view_link || null,
          drive_status: existing?.drive_status || 'pending',
          drive_error: null,
          drive_synced_at: existing?.drive_synced_at || null,
          payload: ciData,
        };

        const { error: initialSaveError } = await db.from('ci_documents').upsert(row, { onConflict: 'id' });
        if (initialSaveError) throw initialSaveError;

        const driveConfig = await readDriveConfig();
        const statusBefore = getDriveStatusSummary(driveConfig);
        if (pdfBase64 && statusBefore.configured) {
          try {
            const uploaded = await uploadCIPdfToGoogleDrive({
              storedConfig: driveConfig,
              fileName,
              pdfBase64,
              existingFileId: existing?.drive_file_id,
              numeroCI: String(ciData.numeroCI || ''),
              proprioPublico: String(ciData.proprioPublico || ''),
            });
            row.drive_file_id = uploaded.fileId;
            row.drive_web_view_link = uploaded.webViewLink;
            row.drive_status = 'synced';
            row.drive_synced_at = new Date().toISOString();
            row.drive_error = null;
            if (uploaded.folderId && driveConfig && !driveConfig.folderId) {
              await writeDriveConfig({ ...driveConfig, folderId: uploaded.folderId });
            }
          } catch (err) {
            row.drive_status = 'error';
            row.drive_error = err instanceof Error ? err.message : 'Falha ao enviar para o Google Drive.';
          }
        } else if (!statusBefore.configured) {
          row.drive_status = 'pending';
          row.drive_error = 'Google Drive ainda não conectado.';
        }

        const { error: upsertError } = await db.from('ci_documents').upsert(row, { onConflict: 'id' });
        if (upsertError) throw upsertError;
        return res.status(201).json({ item: mapCIRow(row), driveStatus: getDriveStatusSummary(await readDriveConfig()) });
      }

      const ciSync = path.match(/^\/cis\/([^/]+)\/sync-drive$/);
      if (ciSync && req.method === 'POST') {
        const id = decodeURIComponent(ciSync[1]);
        const pdfBase64 = clean(req.body?.pdfBase64, 15_000_000);
        const { data: row, error } = await db.from('ci_documents').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!row) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        if (!pdfBase64) return res.status(400).json({ error: 'PDF não fornecido para sincronização.' });

        const driveConfig = await readDriveConfig();
        const fileName = clean(req.body?.fileName, 200) || row.pdf_file_name || `CI_${String(row.numero_ci).replace(/[^\w-]+/g, '_')}.pdf`;
        try {
          const uploaded = await uploadCIPdfToGoogleDrive({
            storedConfig: driveConfig,
            fileName,
            pdfBase64,
            existingFileId: row.drive_file_id,
            numeroCI: String(row.numero_ci || ''),
            proprioPublico: String(row.payload?.proprioPublico || ''),
          });
          const updates = {
            pdf_file_name: uploaded.fileName,
            drive_file_id: uploaded.fileId,
            drive_web_view_link: uploaded.webViewLink,
            drive_status: 'synced',
            drive_synced_at: new Date().toISOString(),
            drive_error: null,
          };
          await db.from('ci_documents').update(updates).eq('id', id);
          if (uploaded.folderId && driveConfig && !driveConfig.folderId) {
            await writeDriveConfig({ ...driveConfig, folderId: uploaded.folderId });
          }
          return res.json({ item: mapCIRow({ ...row, ...updates }), driveStatus: getDriveStatusSummary(await readDriveConfig()) });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'Falha ao enviar para o Google Drive.';
          await db.from('ci_documents').update({ drive_status: 'error', drive_error: errMsg }).eq('id', id);
          return res.status(502).json({ error: errMsg, item: mapCIRow({ ...row, drive_status: 'error', drive_error: errMsg }), driveStatus: getDriveStatusSummary(driveConfig) });
        }
      }

      const ciOne = path.match(/^\/cis\/([^/]+)$/);
      if (ciOne && req.method === 'PATCH') {
        const id = decodeURIComponent(ciOne[1]);
        const { data: row, error } = await db.from('ci_documents').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!row) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        let nextPayload = row.payload;
        if (typeof req.body?.idEciga === 'string') {
          nextPayload = { ...nextPayload, idEciga: req.body.idEciga.trim().slice(0, 120) };
        }
        if (req.body?.data && typeof req.body.data === 'object') {
          nextPayload = req.body.data;
        }
        await db.from('ci_documents').update({ payload: nextPayload }).eq('id', id);
        return res.json({ item: mapCIRow({ ...row, payload: nextPayload }) });
      }

      if (ciOne && req.method === 'DELETE') {
        const id = decodeURIComponent(ciOne[1]);
        const { error } = await db.from('ci_documents').delete().eq('id', id);
        if (error) throw error;
        return res.json({ ok: true });
      }

      if (path === '/drive/status' && req.method === 'GET') {
        return res.json({ driveStatus: getDriveStatusSummary(await readDriveConfig()) });
      }

      if (path === '/drive/oauth/start' && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode conectar o Google Drive.' });
        try {
          const redirectUri = `${requestOrigin(req)}/api/drive/oauth/callback`;
          const authUrl = buildGoogleOAuthUrl(redirectUri, signOAuthState(staffProfile.email));
          return res.json({ authUrl });
        } catch (err) {
          return res.status(400).json({ error: err instanceof Error ? err.message : 'OAuth do Google não configurado.' });
        }
      }

      if (path === '/drive/webhook' && req.method === 'POST') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode configurar o conector.' });
        const webhookUrl = clean(req.body?.webhookUrl, 600);
        if (webhookUrl && !/^https:\/\/.+/i.test(webhookUrl)) {
          return res.status(400).json({ error: 'Informe uma URL HTTPS válida (ex.: Web App do Google Apps Script).' });
        }
        const current = (await readDriveConfig()) || {};
        if (!webhookUrl) {
          const next = { ...current };
          delete next.webhookUrl;
          if (next.mode === 'webhook') delete next.mode;
          await writeDriveConfig(Object.keys(next).length ? next : null);
        } else {
          await writeDriveConfig({ ...current, mode: 'webhook', webhookUrl, updatedAt: new Date().toISOString() });
        }
        return res.json({ driveStatus: getDriveStatusSummary(await readDriveConfig()) });
      }

      if (path === '/drive/connection' && req.method === 'DELETE') {
        if (!staffProfile.isMaster) return res.status(403).json({ error: 'Apenas o usuário master pode desconectar o Google Drive.' });
        await writeDriveConfig(null);
        return res.json({ driveStatus: getDriveStatusSummary(null) });
      }
    }

    return res.status(404).json({ error: 'Rota não encontrada.' });
  } catch (error) {
    console.error('[vercel-api] request failed', error);
    const requestPath = new URL(req.url || '/', 'https://vercel.invalid').pathname;
    if (/^(?:\/api)?\/(?:cis(?:\/|$)|drive\/)/.test(requestPath)) {
      const message = error instanceof Error ? error.message : 'Erro interno na operação de C.I. ou Google Drive.';
      return res.status(500).json({ error: message });
    }
    return res.status(500).json({ error: 'Falha ao processar a solicitação.' });
  }
}
