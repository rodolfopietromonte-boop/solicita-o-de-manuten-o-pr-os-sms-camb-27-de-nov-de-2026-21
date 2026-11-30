import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'DELETE') return res.status(405).json({ error: 'Método não permitido.' });
  if (!db || !authClient) return res.status(503).json({ error: 'Configure as variáveis de ambiente do Supabase na Vercel.' });

  try {
    const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Autenticação obrigatória.' });
    const { data, error: authError } = await authClient.auth.getUser(token);
    const userEmail = data.user?.email?.trim().toLowerCase();
    if (authError || !userEmail) return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });
    if (userEmail !== masterEmail) return res.status(403).json({ error: 'Apenas o usuário master pode gerenciar a equipe.' });

    const targetEmail = decodeURIComponent(String(req.query.email || '')).trim().toLowerCase();
    if (!targetEmail || targetEmail === masterEmail) return res.status(400).json({ error: 'O usuário master não pode ser removido.' });
    const { error } = await db.from('maintenance_staff').delete().eq('email', targetEmail);
    if (error) throw error;

    const { data: staff, error: listError } = await db.from('maintenance_staff').select('email,name,role,active,added_at').order('added_at');
    if (listError) throw listError;
    return res.status(200).json({ staff: (staff || []).map((member) => ({ email: member.email, name: member.name, role: member.role, active: member.active, addedAt: member.added_at })) });
  } catch (error) {
    console.error('[admin-staff-delete] request failed', error);
    return res.status(500).json({ error: 'Falha ao remover membro da equipe.' });
  }
}
