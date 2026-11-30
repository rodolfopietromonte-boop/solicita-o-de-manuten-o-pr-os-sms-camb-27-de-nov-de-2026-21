import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface ApiRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: Record<string, any>;
}

export interface ApiResponse {
  setHeader: (name: string, value: string) => ApiResponse | void;
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export interface StaffProfile {
  uid: string;
  email: string;
  name: string;
  role: 'master' | 'technician';
  isMaster: boolean;
}

export const MASTER_EMAIL = (
  process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br'
)
  .trim()
  .toLowerCase();

export function getSupabaseClients(): {
  db: SupabaseClient | null;
  authClient: SupabaseClient | null;
} {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const authKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
  const authClient =
    supabaseUrl && authKey
      ? createClient(supabaseUrl, authKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  return { db, authClient };
}

export function clean(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function dateParts(date = new Date()): Record<string, string> {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .formatToParts(date)
    .reduce<Record<string, string>>((out, part) => {
      out[part.type] = part.value;
      return out;
    }, {});
}

export function stamp(): string {
  const p = dateParts();
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

export function sla(priority: string): string {
  if (priority === 'Emergência') return 'Atendimento imediato (até 2h)';
  if (priority === 'Alta') return 'Até 24 horas';
  if (priority === 'Normal') return 'Até 48 horas';
  return 'Até 72 horas úteis';
}

export async function readOrders(db: SupabaseClient): Promise<Record<string, any>[]> {
  const { data, error } = await db
    .from('maintenance_orders')
    .select('payload')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((row) => row.payload as Record<string, any>);
}

export async function authorizeStaff(
  req: ApiRequest,
  db: SupabaseClient,
  authClient: SupabaseClient
): Promise<StaffProfile | null> {
  const authHeader = req.headers.authorization;
  const token =
    typeof authHeader === 'string'
      ? authHeader.match(/^Bearer\s+(.+)$/i)?.[1]
      : undefined;

  if (!token) return null;

  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user?.email) return null;

  const email = data.user.email.trim().toLowerCase();
  const { data: member, error: memberError } = await db
    .from('maintenance_staff')
    .select('*')
    .eq('email', email)
    .eq('active', true)
    .maybeSingle();

  if (memberError) throw memberError;

  const isMaster = email === MASTER_EMAIL;
  if (!isMaster && (!member || !data.user.email_confirmed_at)) {
    return null;
  }

  return {
    uid: data.user.id,
    email,
    name:
      member?.name ||
      String(data.user.user_metadata?.full_name || email.split('@')[0]),
    role: isMaster ? 'master' : 'technician',
    isMaster,
  };
}
