// Regras puras do portal de Solicitação de Manutenção (sem I/O), testáveis isoladamente.

export const PROTOCOL_PATTERN = /^OS-(\d{4})-(\d{4,})$/;

export function isValidProtocol(value: unknown): boolean {
  return typeof value === 'string' && PROTOCOL_PATTERN.test(value.trim());
}

/** SLA textual por prioridade, como exibido ao solicitante. */
export function slaTarget(priority: string): string {
  if (priority === 'Emergência') return 'Atendimento imediato (até 2h)';
  if (priority === 'Alta') return 'Até 24 horas';
  if (priority === 'Normal') return 'Até 48 horas';
  return 'Até 72 horas úteis';
}

/** Próximo protocolo OS-ANO-NNNN a partir dos protocolos existentes do ano. */
export function nextProtocol(existing: Iterable<unknown>, year: number): string {
  let max = 0;
  for (const item of existing) {
    const match = typeof item === 'string' ? item.match(PROTOCOL_PATTERN) : null;
    if (match && Number(match[1]) === year) max = Math.max(max, Number(match[2]));
  }
  return `OS-${year}-${String(max + 1).padStart(4, '0')}`;
}

/** Limpa texto de entrada: só string, sem espaços nas pontas, com teto de tamanho. */
export function cleanText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Verdadeiro quando o payload foi excluído logicamente (nunca há delete físico). */
export function isLogicallyDeleted(payload: unknown): boolean {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      (payload as Record<string, unknown>).deletedAt
  );
}

export interface PublicTimelineEvent {
  id: string;
  at: string;
  status: string;
  note: string;
  actor: string;
}

export interface PublicOrderView {
  protocol: string;
  title: string;
  unit: string;
  sectorLocation: string;
  discipline: string;
  buildingSpecialty?: string;
  equipmentName?: string;
  priority: string;
  status: string;
  assignedTechnician: string;
  createdAt: string;
  updatedAt: string;
  slaTarget: string;
  timeline: PublicTimelineEvent[];
}

/** Remove e-mail entre parênteses do ator da timeline (ex.: "Nome (a@b.c)" -> "Nome"). */
function publicActor(value: unknown, requesterName?: unknown): string {
  let actor = cleanText(value, 160)
    .replace(/\s*\([^)]*@[^)]*\)\s*/g, ' ')
    .trim();
  // O evento de abertura tem o solicitante como ator: mascara o nome.
  const requester = cleanText(requesterName, 160);
  if (requester && actor.toLowerCase().includes(requester.toLowerCase())) {
    actor = actor
      .replace(new RegExp(requester.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), 'Solicitante')
      .trim();
  }
  return actor;
}

/**
 * Visão pública mínima de uma OS (consulta por protocolo sem login).
 * NUNCA inclui solicitante/contato, supervisor local, série/patrimônio,
 * descrição, notas de acesso nem fabricante/modelo.
 */
export function publicOrderView(order: Record<string, any>): PublicOrderView {
  const view: PublicOrderView = {
    protocol: cleanText(order?.protocol, 40),
    title: cleanText(order?.title, 300),
    unit: cleanText(order?.unit, 200),
    sectorLocation: cleanText(order?.sectorLocation, 200),
    discipline: cleanText(order?.discipline, 40),
    priority: cleanText(order?.priority, 40),
    status: cleanText(order?.status, 40),
    assignedTechnician: cleanText(order?.assignedTechnician, 160),
    createdAt: cleanText(order?.createdAt, 60),
    updatedAt: cleanText(order?.updatedAt, 60),
    slaTarget: cleanText(order?.slaTarget, 120),
    timeline: (Array.isArray(order?.timeline) ? order.timeline : []).map(
      (event: Record<string, any>) => ({
        id: cleanText(event?.id, 80),
        at: cleanText(event?.at, 60),
        status: cleanText(event?.status, 40),
        note: cleanText(event?.note, 600),
        actor: publicActor(event?.actor, order?.requesterName),
      })
    ),
  };
  const buildingSpecialty = cleanText(order?.buildingSpecialty, 160);
  if (buildingSpecialty) view.buildingSpecialty = buildingSpecialty;
  const equipmentName = cleanText(order?.equipmentName, 200);
  if (equipmentName) view.equipmentName = equipmentName;
  return view;
}

export const MAX_PDF_BYTES = 3 * 1024 * 1024;

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Decodifica os primeiros bytes de um base64 já validado (para o magic %PDF-). */
function firstBytes(base64: string, count: number): number[] {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of base64) {
    if (char === '=') break;
    const value = BASE64_ALPHABET.indexOf(char);
    if (value < 0) break;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
      if (bytes.length >= count) break;
    }
  }
  return bytes;
}

/**
 * Valida um upload de PDF (nome, base64, magic %PDF- e teto de 3 MB
 * decodificado) antes de enviar ao Google Drive.
 */
export function validatePdfUpload(input: {
  fileName?: unknown;
  pdfBase64?: unknown;
}): { ok: true } | { ok: false; error: string } {
  const fileName = typeof input?.fileName === 'string' ? input.fileName.trim() : '';
  if (!fileName) return { ok: false, error: 'Informe o nome do arquivo PDF.' };
  if (fileName.includes('/') || fileName.includes('\\')) {
    return { ok: false, error: 'Nome de arquivo PDF inválido.' };
  }
  if (!/\.pdf$/i.test(fileName) || fileName.length <= 4) {
    return { ok: false, error: 'O arquivo deve ser um PDF (.pdf).' };
  }

  const raw = typeof input?.pdfBase64 === 'string' ? input.pdfBase64 : '';
  const base64 = raw
    .replace(/^data:[^;]+;base64,/i, '')
    .replace(/\s+/g, '');
  if (!base64) return { ok: false, error: 'Conteúdo PDF em base64 está vazio.' };
  if (
    base64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
  ) {
    return { ok: false, error: 'Conteúdo PDF em base64 inválido.' };
  }

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const decodedSize = (base64.length / 4) * 3 - padding;
  if (decodedSize > MAX_PDF_BYTES) {
    return { ok: false, error: 'O PDF excede o tamanho máximo de 3 MB.' };
  }

  const magic = firstBytes(base64, 5);
  const expected = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  if (magic.length < 5 || expected.some((byte, i) => magic[i] !== byte)) {
    return { ok: false, error: 'O conteúdo enviado não é um PDF válido.' };
  }

  return { ok: true };
}

/**
 * Rate limiter puro (janela deslizante em memória, por chave).
 * check(key, now) retorna true e consome uma vaga, ou false se estourou.
 */
export function createRateLimiter(options: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string, now: number = Date.now()): boolean {
      const cutoff = now - options.windowMs;
      const recent = (hits.get(key) || []).filter((at) => at > cutoff);
      if (recent.length >= options.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

/** Prazo SLA em horas por prioridade. */
export function slaHoursForPriority(priority: string): number {
  if (priority === 'Emergência') return 2;
  if (priority === 'Alta') return 24;
  if (priority === 'Normal') return 48;
  return 72;
}

export interface SlaStatusInfo {
  state: 'completed' | 'overdue' | 'warning' | 'ok';
  label: string;
  remainingHours: number;
}

function parseBrDate(value: string): Date | null {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  const date = match
    ? new Date(
        Number(match[3]),
        Number(match[2]) - 1,
        Number(match[1]),
        Number(match[4] || 0),
        Number(match[5] || 0)
      )
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Calcula o estado visual do SLA de uma OS aberta. */
export function getSlaStatus(
  createdAt: string,
  priority: string,
  status: string,
  nowMs: number = Date.now()
): SlaStatusInfo {
  if (status === 'Concluída') {
    return { state: 'completed', label: 'Concluída', remainingHours: Infinity };
  }
  const opened = parseBrDate(createdAt);
  if (!opened) {
    return { state: 'ok', label: 'No prazo', remainingHours: slaHoursForPriority(priority) };
  }
  const slaHours = slaHoursForPriority(priority);
  const elapsedHours = (nowMs - opened.getTime()) / (60 * 60 * 1000);
  const remainingHours = slaHours - elapsedHours;

  if (remainingHours <= 0) {
    const overdue = Math.max(1, Math.round(Math.abs(remainingHours)));
    const label = overdue >= 48 ? `SLA vencido · ${Math.round(overdue / 24)}d` : `SLA vencido · ${overdue}h`;
    return { state: 'overdue', label, remainingHours };
  }

  const warningThreshold = priority === 'Emergência' ? 1 : Math.min(6, slaHours * 0.25);
  const left = Math.max(1, Math.ceil(remainingHours));
  const label = left >= 48 ? `Vence em ${Math.round(left / 24)}d` : `Vence em ${left}h`;
  return {
    state: remainingHours <= warningThreshold ? 'warning' : 'ok',
    label,
    remainingHours,
  };
}

export const OVERDUE_THRESHOLD_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface OverdueOrderInfo {
  isOverdue: boolean;
  daysOpen: number;
  overdueDays: number;
}

/** Calcula se uma OS aberta atingiu o limite de dias em atraso (padrão: 5 dias). */
export function getOrderOverdueInfo(
  createdAt: string | undefined | null,
  status: string,
  nowMs: number = Date.now(),
  thresholdDays: number = OVERDUE_THRESHOLD_DAYS
): OverdueOrderInfo {
  if (status === 'Concluída' || status === 'Cancelada' || !createdAt) {
    return { isOverdue: false, daysOpen: 0, overdueDays: 0 };
  }
  const opened = parseBrDate(createdAt);
  if (!opened) {
    return { isOverdue: false, daysOpen: 0, overdueDays: 0 };
  }
  const elapsedMs = nowMs - opened.getTime();
  const daysOpen = Math.max(0, Math.floor(elapsedMs / DAY_MS));
  const isOverdue = elapsedMs >= thresholdDays * DAY_MS;
  return {
    isOverdue,
    daysOpen,
    overdueDays: isOverdue ? Math.max(0, daysOpen - thresholdDays) : 0,
  };
}

export const MAX_ORDER_PHOTOS = 3;
const MAX_PHOTO_DATA_URL_LEN = 550_000; // ~400 KB image in base64 data URI

/** Valida e higieniza até 3 fotos anexadas na abertura da OS. */
export function sanitizeOrderPhotos(
  raw: unknown
): Array<{ id: string; name: string; dataUrl: string }> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: Array<{ id: string; name: string; dataUrl: string }> = [];
  for (const item of raw) {
    if (result.length >= MAX_ORDER_PHOTOS) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : '';
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(dataUrl)) {
      continue;
    }
    if (dataUrl.length > MAX_PHOTO_DATA_URL_LEN) continue;
    const id = cleanText(obj.id, 60) || `photo-${result.length + 1}`;
    const name = cleanText(obj.name, 120) || `foto-${result.length + 1}.jpg`;
    result.push({ id, name, dataUrl });
  }
  return result.length > 0 ? result : undefined;
}
