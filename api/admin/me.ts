import { createClient } from '@supabase/supabase-js';

type ApiRequest = {
  method?: string;
  headers: { authorization?: string | string[] };
};

type ApiResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
};

const masterEmail = (
  process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br'
).trim().toLowerCase();

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !authKey || !serviceKey) {
    res.status(503).json({
      error: 'Autenticação Supabase não configurada nas variáveis de ambiente da Vercel.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  const match = typeof authHeader === 'string'
    ? authHeader.match(/^Bearer\s+(.+)$/i)
    : null;
  if (!match) {
    res.status(401).json({ error: 'Autenticação obrigatória.' });
    return;
  }

  try {
    const authClient = createClient(supabaseUrl, authKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const db = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(match[1]);
    if (error || !data.user) {
      res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
      return;
    }

    const email = String(data.user.email || '').trim().toLowerCase();
    if (!email) {
      res.status(403).json({ error: 'Conta sem e-mail identificado.' });
      return;
    }

    const isMaster = email === masterEmail;
    const { data: member, error: memberError } = await db
      .from('maintenance_staff')
      .select('name,role,active')
      .eq('email', email)
      .maybeSingle();
    if (memberError) throw memberError;

    if (!isMaster && (!member?.active || !data.user.email_confirmed_at)) {
      res.status(403).json({
        error: 'Este e-mail não está autorizado na equipe de manutenção ou ainda não foi verificado.',
      });
      return;
    }

    res.status(200).json({
      authorized: true,
      uid: data.user.id,
      email,
      name: member?.name || String(data.user.user_metadata?.full_name || email.split('@')[0]),
      role: isMaster ? 'master' : 'technician',
      isMaster,
    });
  } catch {
    res.status(500).json({ error: 'Falha ao validar credenciais no servidor.' });
  }
}
