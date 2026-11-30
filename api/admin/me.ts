import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

type ApiRequest = {
  method?: string;
  headers: { authorization?: string | string[] };
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
};

type StaffEntry = {
  email: string;
  name: string;
  role: 'master' | 'technician';
  active: boolean;
};

const masterEmail = (
  process.env.MASTER_ADMIN_EMAIL || 'manutencaosaude@cambe.pr.gov.br'
).trim().toLowerCase();

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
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
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(match[1]);
    if (error || !data.user) {
      res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
      return;
    }

    const email = String(data.user.email || '').trim().toLowerCase();
    if (!email) {
      res.status(403).json({ error: 'Conta sem e-mail identificado.' });
      return;
    }

    const staffPath = path.join(process.cwd(), 'data', 'authorized_staff.json');
    let staff: StaffEntry[] = [];
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(staffPath, 'utf8'));
      if (Array.isArray(parsed)) staff = parsed as StaffEntry[];
    } catch {
      staff = [];
    }

    const isMaster = email === masterEmail;
    const entry = staff.find((member) =>
      member.email.toLowerCase() === email && member.active
    );
    if (!isMaster && (!entry || !data.user.email_confirmed_at)) {
      res.status(403).json({
        error: 'Este e-mail não está autorizado na equipe de manutenção ou ainda não foi verificado.',
      });
      return;
    }

    res.status(200).json({
      authorized: true,
      uid: data.user.id,
      email,
      name: entry?.name || String(data.user.user_metadata?.full_name || email.split('@')[0]),
      role: isMaster ? 'master' : 'technician',
      isMaster,
    });
  } catch {
    res.status(500).json({ error: 'Falha ao validar credenciais no servidor.' });
  }
}
