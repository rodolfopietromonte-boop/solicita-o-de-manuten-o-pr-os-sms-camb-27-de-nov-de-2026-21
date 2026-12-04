const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const authKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();

export function hasServerSupabaseConfig() {
  return Boolean(supabaseUrl && serviceKey && authKey);
}

export async function supabaseRest(path: string, init: RequestInit = {}) {
  if (!supabaseUrl || !serviceKey) throw new Error('Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no servidor.');
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const text = await response.text();
  let result: any = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      throw new Error(`Supabase retornou HTTP ${response.status}: ${text.slice(0, 300)}`);
    }
  }
  if (!response.ok) {
    throw new Error(String(result?.message || result?.details || `Supabase retornou HTTP ${response.status}.`));
  }
  return result;
}

export async function authorizeStaff(token: string) {
  if (!supabaseUrl || !authKey) throw new Error('Configure SUPABASE_URL e SUPABASE_ANON_KEY no servidor.');
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: authKey, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  const user = await response.json() as { email?: string; email_confirmed_at?: string; user_metadata?: Record<string, unknown> };
  const email = String(user.email || '').trim().toLowerCase();
  if (!email) return null;
  const isMaster = email === masterEmail;
  let member: { name?: string; active?: boolean } | undefined;
  if (!isMaster) {
    const query = new URLSearchParams({ select: 'name,active', email: `eq.${email}`, active: 'eq.true' });
    const staff = await supabaseRest(`maintenance_staff?${query.toString()}`) as Array<{ name?: string; active?: boolean }>;
    member = staff[0];
    if (!member || !user.email_confirmed_at) return null;
  }
  return {
    email,
    isMaster,
    name: member?.name || String(user.user_metadata?.full_name || email.split('@')[0]),
  };
}

export function getSupabaseRestUrl() {
  if (!supabaseUrl) throw new Error('Configure SUPABASE_URL no servidor.');
  return supabaseUrl;
}

export function getServiceKey() {
  if (!serviceKey) throw new Error('Configure SUPABASE_SERVICE_ROLE_KEY no servidor.');
  return serviceKey;
}

export function getAuthKey() {
  if (!authKey) throw new Error('Configure SUPABASE_ANON_KEY no servidor.');
  return authKey;
}
