import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!db || !authClient) return res.status(503).json({ error: 'Configure as variáveis de ambiente do Supabase na Vercel.' });
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

  try {
    const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Autenticação obrigatória.' });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    const email = authData.user?.email?.trim().toLowerCase();
    if (authError || !email) return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });
    if (email !== masterEmail) return res.status(403).json({ error: 'Apenas o usuário master pode gerenciar a equipe.' });

    if (req.method === 'POST') {
      const memberEmail = clean(req.body?.email, 160).toLowerCase();
      const name = clean(req.body?.name, 120) || memberEmail.split('@')[0];
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberEmail)) return res.status(400).json({ error: 'Informe um e-mail válido.' });
      if (memberEmail === masterEmail) return res.status(400).json({ error: 'O usuário master já possui autorização.' });
      if (password.length < 8) return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres.' });

      const { data: created, error: createError } = await db.auth.admin.createUser({
        email: memberEmail,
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
        { email: memberEmail, name, role: 'technician', active: true },
        { onConflict: 'email' }
      );
      if (staffError) {
        await db.auth.admin.deleteUser(created.user.id);
        throw staffError;
      }
    }

    const { data, error } = await db.from('maintenance_staff').select('email,name,role,active,added_at').order('added_at');
    if (error) throw error;
    const staff = data || [];
    if (!staff.some((member) => member.email.toLowerCase() === masterEmail)) {
      staff.unshift({ email: masterEmail, name: 'Usuário Master · Almoxarifado e Manutenção', role: 'master', active: true, added_at: new Date().toISOString() });
    }
    return res.status(req.method === 'POST' ? 201 : 200).json({
      staff: staff.map((member) => ({ email: member.email, name: member.name, role: member.role, active: member.active, addedAt: member.added_at })),
    });
  } catch (error) {
    console.error('[admin-staff] request failed', error);
    return res.status(500).json({ error: 'Falha ao criar a conta autorizada.' });
  }
}
