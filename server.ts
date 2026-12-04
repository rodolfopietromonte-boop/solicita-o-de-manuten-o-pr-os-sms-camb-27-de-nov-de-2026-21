import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import {
  buildGoogleOAuthUrl,
  exchangeCodeForTokens,
  getDriveStatusSummary,
  uploadCIPdfToGoogleDrive,
  type DriveStoredConfig,
} from './lib/googleDrive';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'maintenance_orders.json');
const STAFF_FILE = path.join(DATA_DIR, 'authorized_staff.json');
const CI_FILE = path.join(DATA_DIR, 'ci_documents.json');
const DRIVE_CONFIG_FILE = path.join(DATA_DIR, 'drive_config.json');
const MASTER_EMAIL = (
  process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br'
)
  .trim()
  .toLowerCase();

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''
).trim();
const SUPABASE_AUTH_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

let supabaseAuthClient: SupabaseClient | null = null;

function getSupabaseAuthClient(): SupabaseClient | null {
  if (supabaseAuthClient) return supabaseAuthClient;
  if (!SUPABASE_URL || !SUPABASE_AUTH_KEY) return null;
  supabaseAuthClient = createClient(SUPABASE_URL, SUPABASE_AUTH_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAuthClient;
}

interface StaffEntry {
  email: string;
  name: string;
  role: 'master' | 'technician';
  active: boolean;
  addedAt: string;
}

interface AuthenticatedStaffRequest extends Request {
  staffUser?: {
    uid: string;
    email: string;
    name: string;
    role: 'master' | 'technician';
    isMaster: boolean;
  };
}

type Discipline = 'predial' | 'equipamento_medico';
type OrderStatus =
  | 'Recebida'
  | 'Em Triagem'
  | 'Em Execução'
  | 'Aguardando Peça'
  | 'Concluída';
type PriorityLevel = 'Baixa' | 'Normal' | 'Alta' | 'Emergência';

interface TimelineEvent {
  id: string;
  at: string;
  status: OrderStatus;
  actor: string;
  note: string;
}

interface StoredOrder {
  protocol: string;
  createdAt: string;
  updatedAt: string;
  slaTarget: string;
  status: OrderStatus;
  discipline: Discipline;
  unit: string;
  sectorLocation: string;
  requesterName: string;
  requesterContact: string;
  localSupervisor: string;

  // Predial fields
  buildingSpecialty?: string;
  interventionType?: string;
  operationalImpact?: string;
  referencePoint?: string;

  // Medical Equipment fields
  equipmentCategory?: string;
  equipmentName?: string;
  serviceType?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  assetTag?: string;
  equipmentCondition?: string;
  hasBackupUnit?: string;

  // Occurrence & Scheduling
  priority: PriorityLevel;
  title: string;
  description: string;
  accessNotes: string;

  // Technical execution tracking
  assignedTechnician: string;
  timeline: TimelineEvent[];
}

function ensureDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(STAFF_FILE)) {
    const initialStaff: StaffEntry[] = [
      {
        email: MASTER_EMAIL,
        name: 'Usuário Master · Almoxarifado e Manutenção',
        role: 'master',
        active: true,
        addedAt: new Date().toISOString(),
      },
    ];
    fs.writeFileSync(STAFF_FILE, JSON.stringify(initialStaff, null, 2), 'utf8');
  }
}

function readStaff(): StaffEntry[] {
  ensureDb();
  try {
    const raw = fs.readFileSync(STAFF_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? (parsed as StaffEntry[]) : [];
    if (!list.some((s) => s.email.toLowerCase() === MASTER_EMAIL)) {
      list.unshift({
        email: MASTER_EMAIL,
        name: 'Usuário Master · Almoxarifado e Manutenção',
        role: 'master',
        active: true,
        addedAt: new Date().toISOString(),
      });
    }
    return list;
  } catch {
    return [
      {
        email: MASTER_EMAIL,
        name: 'Usuário Master · Almoxarifado e Manutenção',
        role: 'master',
        active: true,
        addedAt: new Date().toISOString(),
      },
    ];
  }
}

function writeStaff(staff: StaffEntry[]): void {
  ensureDb();
  fs.writeFileSync(STAFF_FILE, JSON.stringify(staff, null, 2), 'utf8');
}

async function requireAuthorizedStaff(
  req: AuthenticatedStaffRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({
      error: 'Autenticação obrigatória para atualizar o status das solicitações.',
    });
    return;
  }

  try {
    const supabaseAuth = getSupabaseAuthClient();
    if (!supabaseAuth) {
      res.status(503).json({
        error:
          'Autenticação Supabase não configurada no servidor (defina SUPABASE_URL e SUPABASE_ANON_KEY).',
      });
      return;
    }

    const { data, error } = await supabaseAuth.auth.getUser(match[1]);
    if (error || !data.user) {
      res.status(401).json({
        error: 'Sessão expirada ou inválida. Faça login novamente.',
      });
      return;
    }

    const email = String(data.user.email || '').trim().toLowerCase();
    if (!email) {
      res.status(403).json({ error: 'Conta sem e-mail identificado.' });
      return;
    }

    const emailVerified = Boolean(data.user.email_confirmed_at);
    const isMaster = email === MASTER_EMAIL;
    const staffList = readStaff();
    const entry = staffList.find(
      (s) => s.email.toLowerCase() === email && s.active
    );

    if (!isMaster && (!entry || !emailVerified)) {
      res.status(403).json({
        error:
          'Este e-mail não está autorizado na equipe de manutenção ou ainda não foi verificado.',
      });
      return;
    }

    req.staffUser = {
      uid: data.user.id,
      email,
      name:
        entry?.name ||
        String(
          data.user.user_metadata?.full_name ||
            email.split('@')[0] ||
            'Equipe Técnica'
        ),
      role: isMaster ? 'master' : 'technician',
      isMaster,
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Sessão expirada ou inválida. Faça login novamente.',
    });
  }
}

function readOrders(): StoredOrder[] {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOrders(orders: StoredOrder[]): void {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

interface StoredCIItem {
  id: string;
  savedAt: string;
  createdBy?: string;
  pdfFileName?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  driveStatus?: 'synced' | 'pending' | 'error';
  driveError?: string;
  driveSyncedAt?: string;
  data: Record<string, any>;
}

function readCIs(): StoredCIItem[] {
  ensureDb();
  try {
    if (!fs.existsSync(CI_FILE)) return [];
    const raw = fs.readFileSync(CI_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredCIItem[]) : [];
  } catch {
    return [];
  }
}

function writeCIs(items: StoredCIItem[]): void {
  ensureDb();
  fs.writeFileSync(CI_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function readDriveConfig(): DriveStoredConfig | null {
  ensureDb();
  try {
    if (!fs.existsSync(DRIVE_CONFIG_FILE)) return null;
    const raw = fs.readFileSync(DRIVE_CONFIG_FILE, 'utf8');
    return JSON.parse(raw) as DriveStoredConfig;
  } catch {
    return null;
  }
}

function writeDriveConfig(config: DriveStoredConfig | null): void {
  ensureDb();
  if (!config) {
    if (fs.existsSync(DRIVE_CONFIG_FILE)) fs.unlinkSync(DRIVE_CONFIG_FILE);
    return;
  }
  fs.writeFileSync(DRIVE_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
}

const OAUTH_STATE_SECRET =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.GOOGLE_CLIENT_SECRET ||
  'cambe-local-drive-oauth-secret';

function createSignedOAuthState(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 10 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', OAUTH_STATE_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedOAuthState(state: string): boolean {
  const [payload, sig] = state.split('.');
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac('sha256', OAUTH_STATE_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig !== expected) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return Boolean(parsed.exp && parsed.exp > Date.now());
  } catch {
    return false;
  }
}

function getRequestOrigin(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

function formatNowBr(date = new Date()): { year: string; formatted: string } {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const year = map.year || String(date.getFullYear());
  return {
    year,
    formatted: `${map.day}/${map.month}/${year} ${map.hour}:${map.minute}`,
  };
}

function computeSlaTarget(priority: PriorityLevel): string {
  switch (priority) {
    case 'Emergência':
      return 'Atendimento imediato (até 2h)';
    case 'Alta':
      return 'Até 24 horas';
    case 'Normal':
      return 'Até 48 horas';
    case 'Baixa':
    default:
      return 'Até 72 horas úteis';
  }
}

function generateNextProtocol(orders: StoredOrder[], year: string): string {
  const regex = new RegExp(`^OS-${year}-(\\d+)$`);
  let maxSeq = 0;
  for (const order of orders) {
    const match = String(order.protocol || '').match(regex);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `OS-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

function cleanStr(val: unknown, maxLen = 2000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  ensureDb();

  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/orders', (req, res) => {
    const q = cleanStr(req.query.q, 120).toLowerCase();
    const statusFilter = cleanStr(req.query.status, 40);
    const disciplineFilter = cleanStr(req.query.discipline, 40);

    let orders = [...readOrders()].reverse();

    if (disciplineFilter && disciplineFilter !== 'all') {
      orders = orders.filter((o) => o.discipline === disciplineFilter);
    }

    if (statusFilter && statusFilter !== 'all') {
      orders = orders.filter((o) => o.status === statusFilter);
    }

    if (q) {
      orders = orders.filter(
        (o) =>
          o.protocol.toLowerCase().includes(q) ||
          o.unit.toLowerCase().includes(q) ||
          o.sectorLocation.toLowerCase().includes(q) ||
          o.requesterName.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          (o.equipmentName || '').toLowerCase().includes(q) ||
          (o.assetTag || '').toLowerCase().includes(q) ||
          (o.serialNumber || '').toLowerCase().includes(q) ||
          (o.manufacturer || '').toLowerCase().includes(q) ||
          (o.model || '').toLowerCase().includes(q) ||
          (o.buildingSpecialty || '').toLowerCase().includes(q)
      );
    }

    res.json({ orders });
  });

  app.get('/api/orders/:protocol', (req, res) => {
    const protocol = cleanStr(req.params.protocol, 40).toUpperCase();
    const order = readOrders().find((o) => o.protocol === protocol);
    if (!order) {
      res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
      return;
    }
    res.json({ order });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body || {};
    const discipline = body.discipline === 'equipamento_medico' ? 'equipamento_medico' : 'predial';

    const unit = cleanStr(body.unit, 160);
    const sectorLocation = cleanStr(body.sectorLocation, 160);
    const requesterName = cleanStr(body.requesterName, 140);
    const requesterContact = cleanStr(body.requesterContact, 120);
    const title = cleanStr(body.title, 180);
    const description = cleanStr(body.description, 3000);

    const allowedPriorities: PriorityLevel[] = ['Baixa', 'Normal', 'Alta', 'Emergência'];
    const priority: PriorityLevel = allowedPriorities.includes(body.priority)
      ? body.priority
      : 'Normal';

    if (!unit || !sectorLocation || !requesterName || !title || !description) {
      res.status(400).json({
        error:
          'Preencha os campos obrigatórios: unidade, localização, solicitante, título resumido e descrição.',
      });
      return;
    }

    if (discipline === 'predial') {
      const buildingSpecialty = cleanStr(body.buildingSpecialty, 120);
      if (!buildingSpecialty) {
        res.status(400).json({ error: 'Selecione a especialidade da manutenção predial.' });
        return;
      }
    } else {
      const equipmentName = cleanStr(body.equipmentName, 160);
      const serviceType = cleanStr(body.serviceType, 120);
      if (!equipmentName || !serviceType) {
        res.status(400).json({
          error: 'Informe o equipamento médico e o tipo de serviço técnico solicitado.',
        });
        return;
      }
    }

    const orders = readOrders();
    const { year, formatted } = formatNowBr();
    const protocol = generateNextProtocol(orders, year);
    const slaTarget = computeSlaTarget(priority);

    const newOrder: StoredOrder = {
      protocol,
      createdAt: formatted,
      updatedAt: formatted,
      slaTarget,
      status: 'Recebida',
      discipline,
      unit,
      sectorLocation,
      requesterName,
      requesterContact,
      localSupervisor: cleanStr(body.localSupervisor, 140),

      buildingSpecialty:
        discipline === 'predial' ? cleanStr(body.buildingSpecialty, 120) : undefined,
      interventionType:
        discipline === 'predial' ? cleanStr(body.interventionType, 120) : undefined,
      operationalImpact:
        discipline === 'predial' ? cleanStr(body.operationalImpact, 160) : undefined,
      referencePoint:
        discipline === 'predial' ? cleanStr(body.referencePoint, 240) : undefined,

      equipmentCategory:
        discipline === 'equipamento_medico'
          ? cleanStr(body.equipmentCategory, 120)
          : undefined,
      equipmentName:
        discipline === 'equipamento_medico'
          ? cleanStr(body.equipmentName, 160)
          : undefined,
      serviceType:
        discipline === 'equipamento_medico'
          ? cleanStr(body.serviceType, 120)
          : undefined,
      manufacturer:
        discipline === 'equipamento_medico'
          ? cleanStr(body.manufacturer, 120)
          : undefined,
      model:
        discipline === 'equipamento_medico' ? cleanStr(body.model, 120) : undefined,
      serialNumber:
        discipline === 'equipamento_medico'
          ? cleanStr(body.serialNumber, 120)
          : undefined,
      assetTag:
        discipline === 'equipamento_medico' ? cleanStr(body.assetTag, 120) : undefined,
      equipmentCondition:
        discipline === 'equipamento_medico'
          ? cleanStr(body.equipmentCondition, 160)
          : undefined,
      hasBackupUnit:
        discipline === 'equipamento_medico'
          ? cleanStr(body.hasBackupUnit, 40)
          : undefined,

      priority,
      title,
      description,
      accessNotes: cleanStr(body.accessNotes, 300),
      assignedTechnician: 'Aguardando designação',
      timeline: [
        {
          id: `evt-${crypto.randomUUID()}`,
          at: formatted,
          status: 'Recebida',
          actor: requesterName,
          note: `Solicitação aberta via Central de Manutenção (${
            discipline === 'predial' ? 'Manutenção Predial' : 'Equipamentos Médicos'
          }).`,
        },
      ],
    };

    orders.push(newOrder);
    writeOrders(orders);

    res.status(201).json({ order: newOrder });
  });

  app.get(
    '/api/admin/me',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      res.json({
        authorized: true,
        ...req.staffUser,
      });
    }
  );

  app.get(
    '/api/admin/staff',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode gerenciar a equipe.' });
        return;
      }
      res.json({ staff: readStaff() });
    }
  );

  app.post(
    '/api/admin/staff',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode adicionar membros.' });
        return;
      }
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const name = cleanStr(req.body?.name, 120) || email.split('@')[0];
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Informe um e-mail válido.' });
        return;
      }

      const staff = readStaff();
      const existingIdx = staff.findIndex((s) => s.email.toLowerCase() === email);
      if (existingIdx >= 0) {
        staff[existingIdx].name = name;
        staff[existingIdx].active = true;
      } else {
        staff.push({
          email,
          name,
          role: 'technician',
          active: true,
          addedAt: new Date().toISOString(),
        });
      }
      writeStaff(staff);
      res.status(201).json({ staff });
    }
  );

  app.delete(
    '/api/admin/staff/:email',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode remover membros.' });
        return;
      }
      const targetEmail = cleanStr(req.params.email, 160).toLowerCase();
      if (targetEmail === MASTER_EMAIL) {
        res.status(400).json({ error: 'O usuário master não pode ser removido.' });
        return;
      }
      const next = readStaff().filter((s) => s.email.toLowerCase() !== targetEmail);
      writeStaff(next);
      res.json({ staff: next });
    }
  );

  app.patch(
    '/api/orders/:protocol/progress',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const protocol = cleanStr(req.params.protocol, 40).toUpperCase();
      const allowedStatuses: OrderStatus[] = [
        'Recebida',
        'Em Triagem',
        'Em Execução',
        'Aguardando Peça',
        'Concluída',
      ];

      const newStatus = cleanStr(req.body?.status, 40) as OrderStatus;
      if (!allowedStatuses.includes(newStatus)) {
        res.status(400).json({ error: 'Status de atendimento inválido.' });
        return;
      }

      const orders = readOrders();
      const idx = orders.findIndex((o) => o.protocol === protocol);
      if (idx === -1) {
        res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        return;
      }

      const { formatted } = formatNowBr();
      const assignedTechnician =
        cleanStr(req.body?.assignedTechnician, 120) || orders[idx].assignedTechnician;
      const note =
        cleanStr(req.body?.note, 500) ||
        `Status atualizado para "${newStatus}".`;
      const actorBase =
        cleanStr(req.body?.actor, 80) || req.staffUser?.name || 'Equipe Técnica';
      const staffEmail = req.staffUser?.email || '';
      const actor =
        staffEmail && !actorBase.toLowerCase().includes(staffEmail.toLowerCase())
          ? `${actorBase} (${staffEmail})`
          : actorBase;

      orders[idx].status = newStatus;
      orders[idx].updatedAt = formatted;
      orders[idx].assignedTechnician = assignedTechnician;
      orders[idx].timeline.push({
        id: `evt-${crypto.randomUUID()}`,
        at: formatted,
        status: newStatus,
        actor,
        note,
      });

      writeOrders(orders);
      res.json({ order: orders[idx] });
    }
  );

  // ==================== CIs & GOOGLE DRIVE ====================
  app.get(
    '/api/cis',
    requireAuthorizedStaff,
    (_req: AuthenticatedStaffRequest, res) => {
      const items = readCIs().sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
      );
      const driveStatus = getDriveStatusSummary(readDriveConfig());
      res.json({ items, driveStatus });
    }
  );

  app.post(
    '/api/cis',
    requireAuthorizedStaff,
    async (req: AuthenticatedStaffRequest, res) => {
      const data = req.body?.data as Record<string, any> | undefined;
      if (!data || typeof data !== 'object' || !data.numeroCI) {
        res.status(400).json({ error: 'Dados da C.I. inválidos.' });
        return;
      }

      const pdfBase64 = cleanStr(req.body?.pdfBase64, 15_000_000);
      const fileName = cleanStr(req.body?.fileName, 200) || `CI_${String(data.numeroCI).replace(/[^\w-]+/g, '_')}.pdf`;
      const id = cleanStr(req.body?.id, 80) || `${Date.now()}`;
      const nowIso = new Date().toISOString();

      const list = readCIs();
      const existing = list.find((item) => item.data?.numeroCI === data.numeroCI || item.id === id);

      const entry: StoredCIItem = {
        id: existing?.id || id,
        savedAt: nowIso,
        createdBy: req.staffUser?.email || existing?.createdBy,
        pdfFileName: fileName,
        driveFileId: existing?.driveFileId,
        driveWebViewLink: existing?.driveWebViewLink,
        driveStatus: existing?.driveStatus || 'pending',
        driveError: undefined,
        driveSyncedAt: existing?.driveSyncedAt,
        data,
      };

      writeCIs([
        entry,
        ...list.filter((item) => item.id !== entry.id && item.data?.numeroCI !== data.numeroCI),
      ].slice(0, 200));

      const driveConfig = readDriveConfig();
      const driveStatusBefore = getDriveStatusSummary(driveConfig);

      if (pdfBase64 && driveStatusBefore.configured) {
        try {
          const uploaded = await uploadCIPdfToGoogleDrive({
            storedConfig: driveConfig,
            fileName,
            pdfBase64,
            existingFileId: existing?.driveFileId,
            numeroCI: String(data.numeroCI || ''),
            proprioPublico: String(data.proprioPublico || ''),
          });
          entry.driveFileId = uploaded.fileId;
          entry.driveWebViewLink = uploaded.webViewLink;
          entry.driveStatus = 'synced';
          entry.driveSyncedAt = new Date().toISOString();
          entry.driveError = undefined;
          if (uploaded.folderId && driveConfig && !driveConfig.folderId) {
            writeDriveConfig({ ...driveConfig, folderId: uploaded.folderId });
          }
        } catch (err) {
          entry.driveStatus = 'error';
          entry.driveError =
            err instanceof Error ? err.message : 'Falha ao enviar para o Google Drive.';
        }
      } else if (!driveStatusBefore.configured) {
        entry.driveStatus = 'pending';
        entry.driveError = 'Google Drive ainda não conectado.';
      }

      const next = [
        entry,
        ...list.filter((item) => item.id !== entry.id && item.data?.numeroCI !== data.numeroCI),
      ].slice(0, 200);
      writeCIs(next);

      res.status(201).json({
        item: entry,
        driveStatus: getDriveStatusSummary(readDriveConfig()),
      });
    }
  );

  app.patch(
    '/api/cis/:id',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const id = cleanStr(req.params.id, 80);
      const list = readCIs();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        return;
      }

      if (typeof req.body?.idEciga === 'string') {
        list[idx].data = { ...list[idx].data, idEciga: req.body.idEciga.trim().slice(0, 120) };
      }
      if (req.body?.data && typeof req.body.data === 'object') {
        list[idx].data = req.body.data;
      }
      writeCIs(list);
      res.json({ item: list[idx] });
    }
  );

  app.post(
    '/api/cis/:id/sync-drive',
    requireAuthorizedStaff,
    async (req: AuthenticatedStaffRequest, res) => {
      const id = cleanStr(req.params.id, 80);
      const pdfBase64 = cleanStr(req.body?.pdfBase64, 15_000_000);
      const list = readCIs();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        return;
      }
      if (!pdfBase64) {
        res.status(400).json({ error: 'PDF não fornecido para sincronização.' });
        return;
      }

      const driveConfig = readDriveConfig();
      const fileName =
        cleanStr(req.body?.fileName, 200) ||
        list[idx].pdfFileName ||
        `CI_${String(list[idx].data?.numeroCI || 'nova').replace(/[^\w-]+/g, '_')}.pdf`;

      try {
        const uploaded = await uploadCIPdfToGoogleDrive({
          storedConfig: driveConfig,
          fileName,
          pdfBase64,
          existingFileId: list[idx].driveFileId,
          numeroCI: String(list[idx].data?.numeroCI || ''),
          proprioPublico: String(list[idx].data?.proprioPublico || ''),
        });
        list[idx].pdfFileName = uploaded.fileName;
        list[idx].driveFileId = uploaded.fileId;
        list[idx].driveWebViewLink = uploaded.webViewLink;
        list[idx].driveStatus = 'synced';
        list[idx].driveSyncedAt = new Date().toISOString();
        list[idx].driveError = undefined;
        if (uploaded.folderId && driveConfig && !driveConfig.folderId) {
          writeDriveConfig({ ...driveConfig, folderId: uploaded.folderId });
        }
        writeCIs(list);
        res.json({ item: list[idx], driveStatus: getDriveStatusSummary(readDriveConfig()) });
      } catch (err) {
        list[idx].driveStatus = 'error';
        list[idx].driveError =
          err instanceof Error ? err.message : 'Falha ao enviar para o Google Drive.';
        writeCIs(list);
        res.status(502).json({
          error: list[idx].driveError,
          item: list[idx],
          driveStatus: getDriveStatusSummary(readDriveConfig()),
        });
      }
    }
  );

  app.delete(
    '/api/cis/:id',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const id = cleanStr(req.params.id, 80);
      const list = readCIs();
      const next = list.filter((item) => item.id !== id);
      writeCIs(next);
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/drive/status',
    requireAuthorizedStaff,
    (_req: AuthenticatedStaffRequest, res) => {
      res.json({ driveStatus: getDriveStatusSummary(readDriveConfig()) });
    }
  );

  app.post(
    '/api/drive/oauth/start',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode conectar o Google Drive.' });
        return;
      }
      try {
        const redirectUri = `${getRequestOrigin(req)}/api/drive/oauth/callback`;
        const state = createSignedOAuthState(req.staffUser.email);
        const authUrl = buildGoogleOAuthUrl(redirectUri, state);
        res.json({ authUrl });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'OAuth do Google não configurado.',
        });
      }
    }
  );

  app.get('/api/drive/oauth/callback', async (req, res) => {
    const code = cleanStr(req.query.code, 1000);
    const state = cleanStr(req.query.state, 1000);
    if (!code || !state || !verifySignedOAuthState(state)) {
      res
        .status(400)
        .send('<h2>Autorização inválida ou expirada.</h2><p>Feche esta janela e tente novamente no sistema.</p>');
      return;
    }

    try {
      const redirectUri = `${getRequestOrigin(req)}/api/drive/oauth/callback`;
      const tokens = await exchangeCodeForTokens(code, redirectUri);
      if (tokens.connectedEmail?.toLowerCase() !== 'rodolfopietromonte@gmail.com') {
        res.status(403).send('<h2>Conta Google incorreta</h2><p>Conecte o Google Drive usando rodolfopietromonte@gmail.com.</p>');
        return;
      }
      const current = readDriveConfig() || {};
      const refreshToken = tokens.refreshToken || current.refreshToken;
      if (!refreshToken) {
        res
          .status(400)
          .send('<h2>Nenhum refresh token retornado pelo Google.</h2><p>Remova o acesso anterior na conta Google e tente novamente.</p>');
        return;
      }
      writeDriveConfig({
        ...current,
        mode: 'oauth',
        refreshToken,
        connectedEmail: tokens.connectedEmail || current.connectedEmail,
        updatedAt: new Date().toISOString(),
      });
      res.send(`<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:32px;text-align:center;">
        <h2 style="color:#146C2E;">Google Drive conectado com sucesso!</h2>
        <p>Conta conectada: <strong>${tokens.connectedEmail || 'rodolfopietromonte@gmail.com'}</strong></p>
        <p>Você já pode fechar esta janela.</p>
        <script>
          if (window.opener) {
            window.opener.postMessage({ type: 'google-drive-connected', email: ${JSON.stringify(tokens.connectedEmail || '')} }, '*');
            setTimeout(() => window.close(), 1200);
          }
        </script>
      </body></html>`);
    } catch (err) {
      res
        .status(500)
        .send(`<h2>Erro ao conectar Google Drive</h2><p>${err instanceof Error ? err.message : 'Erro desconhecido'}</p>`);
    }
  });

  app.post(
    '/api/drive/webhook',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode configurar o conector.' });
        return;
      }
      const webhookUrl = cleanStr(req.body?.webhookUrl, 600);
      if (webhookUrl && !/^https:\/\/.+/i.test(webhookUrl)) {
        res.status(400).json({ error: 'Informe uma URL HTTPS válida (ex.: Web App do Google Apps Script).' });
        return;
      }
      const current = readDriveConfig() || {};
      if (!webhookUrl) {
        const next = { ...current };
        delete next.webhookUrl;
        if (next.mode === 'webhook') delete next.mode;
        writeDriveConfig(Object.keys(next).length ? next : null);
      } else {
        writeDriveConfig({
          ...current,
          mode: 'webhook',
          webhookUrl,
          updatedAt: new Date().toISOString(),
        });
      }
      res.json({ driveStatus: getDriveStatusSummary(readDriveConfig()) });
    }
  );

  app.delete(
    '/api/drive/connection',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      if (!req.staffUser?.isMaster) {
        res.status(403).json({ error: 'Apenas o usuário master pode desconectar o Google Drive.' });
        return;
      }
      writeDriveConfig(null);
      res.json({ driveStatus: getDriveStatusSummary(null) });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedInfra Maintenance Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
