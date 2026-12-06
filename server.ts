import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import { uploadPdfToGoogleDrive } from './lib/googleDrive';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'maintenance_orders.json');
const STAFF_FILE = path.join(DATA_DIR, 'authorized_staff.json');
const CI_HISTORY_FILE = path.join(DATA_DIR, 'ci_history.json');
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
  if (!fs.existsSync(CI_HISTORY_FILE)) {
    fs.writeFileSync(CI_HISTORY_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

interface StoredCIHistoryItem {
  id: string;
  savedAt: string;
  savedBy?: string;
  data: Record<string, unknown>;
}

function readCiHistory(): StoredCIHistoryItem[] {
  ensureDb();
  try {
    const raw = fs.readFileSync(CI_HISTORY_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? (parsed as StoredCIHistoryItem[]) : [];
    return list.sort(
      (a, b) =>
        new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime()
    );
  } catch {
    return [];
  }
}

function writeCiHistory(items: StoredCIHistoryItem[]): void {
  ensureDb();
  fs.writeFileSync(CI_HISTORY_FILE, JSON.stringify(items, null, 2), 'utf8');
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
  app.use(express.json({ limit: '10mb' }));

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

  app.delete(
    '/api/orders/:protocol',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const protocol = cleanStr(req.params.protocol, 40).toUpperCase();
      const reason = cleanStr(req.body?.reason, 500);

      if (reason.length < 5) {
        res.status(400).json({
          error: 'Informe o motivo da exclusão (mínimo 5 caracteres).',
        });
        return;
      }

      const orders = readOrders();
      const idx = orders.findIndex((o) => o.protocol === protocol);
      if (idx === -1) {
        res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
        return;
      }

      const next = orders.filter((o) => o.protocol !== protocol);
      writeOrders(next);
      res.json({
        deleted: true,
        protocol,
        reason,
        deletedBy: req.staffUser?.email || 'staff',
      });
    }
  );

  app.get(
    '/api/cis',
    requireAuthorizedStaff,
    (_req: AuthenticatedStaffRequest, res) => {
      res.json({ cis: readCiHistory() });
    }
  );

  app.post(
    '/api/cis',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const rawData = req.body?.data;
      if (!rawData || typeof rawData !== 'object') {
        res.status(400).json({ error: 'Dados da C.I. inválidos.' });
        return;
      }

      const data = rawData as Record<string, unknown>;
      const numeroCI = cleanStr(data.numeroCI, 60);
      if (!numeroCI) {
        res.status(400).json({ error: 'Informe o número da C.I.' });
        return;
      }

      const id = cleanStr(req.body?.id, 80) || `${Date.now()}`;
      const savedAt = cleanStr(req.body?.savedAt, 60) || new Date().toISOString();
      const savedBy = req.staffUser?.email || '';

      const entry: StoredCIHistoryItem = {
        id,
        savedAt,
        savedBy,
        data: { ...data, numeroCI },
      };

      const existing = readCiHistory();
      const normalizedNum = numeroCI.toLowerCase();
      const filtered = existing.filter(
        (item) =>
          item.id !== id &&
          String(item.data?.numeroCI || '').trim().toLowerCase() !== normalizedNum
      );
      const next = [entry, ...filtered].slice(0, 500);
      writeCiHistory(next);
      res.status(201).json({ item: entry, cis: next });
    }
  );

  app.patch(
    '/api/cis/:id',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const id = cleanStr(req.params.id, 80);
      const items = readCiHistory();
      const idx = items.findIndex((item) => item.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
        return;
      }

      const current = items[idx];
      if (typeof req.body?.idEciga === 'string') {
        current.data = {
          ...current.data,
          idEciga: cleanStr(req.body.idEciga, 120),
        };
      }
      if (req.body?.data && typeof req.body.data === 'object') {
        current.data = req.body.data as Record<string, unknown>;
      }
      current.savedBy = req.staffUser?.email || current.savedBy;
      items[idx] = current;
      writeCiHistory(items);
      res.json({ item: current });
    }
  );

  app.delete(
    '/api/cis',
    requireAuthorizedStaff,
    (_req: AuthenticatedStaffRequest, res) => {
      writeCiHistory([]);
      res.json({ deleted: true, cis: [] });
    }
  );

  app.delete(
    '/api/cis/:id',
    requireAuthorizedStaff,
    (req: AuthenticatedStaffRequest, res) => {
      const id = cleanStr(req.params.id, 80);
      const items = readCiHistory();
      const next = items.filter((item) => item.id !== id);
      writeCiHistory(next);
      res.json({ deleted: true, id, cis: next });
    }
  );

  app.post('/api/drive/upload', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const fileName =
        typeof body.fileName === 'string' ? body.fileName.trim() : '';
      const pdfBase64 =
        typeof body.pdfBase64 === 'string' ? body.pdfBase64 : '';
      const documentType = body.documentType === 'os' ? 'os' : 'ci';
      const numeroCI =
        typeof body.numeroCI === 'string' ? body.numeroCI.trim() : '';
      const protocol =
        typeof body.protocol === 'string' ? body.protocol.trim() : '';
      const unit = typeof body.unit === 'string' ? body.unit.trim() : '';

      if (!fileName || !pdfBase64) {
        return res.status(400).json({ error: 'Informe fileName e pdfBase64.' });
      }

      const result = await uploadPdfToGoogleDrive({
        fileName,
        pdfBase64,
        documentType,
        numeroCI,
        protocol,
        unit,
      });

      return res.status(200).json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erro ao enviar PDF para o Google Drive.';
      return res.status(502).json({ error: message });
    }
  });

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
