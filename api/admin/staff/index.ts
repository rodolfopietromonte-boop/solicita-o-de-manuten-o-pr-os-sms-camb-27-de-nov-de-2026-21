import {
  authorizeStaff,
  clean,
  getSupabaseClients,
  MASTER_EMAIL,
  type ApiRequest,
  type ApiResponse,
} from '../../_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const { db, authClient } = getSupabaseClients();
  if (!db || !authClient) {
    return res.status(503).json({
      error: 'Configure as variáveis de ambiente do Supabase na Vercel.',
    });
  }

  try {
    const staffProfile = await authorizeStaff(req, db, authClient);
    if (!staffProfile) {
      return res.status(401).json({
        error: 'Sessão inválida ou conta sem autorização.',
      });
    }
    if (!staffProfile.isMaster) {
      return res.status(403).json({
        error: 'Apenas o usuário master pode gerenciar a equipe.',
      });
    }

    if (req.method === 'GET') {
      const { data, error } = await db
        .from('maintenance_staff')
        .select('*')
        .order('added_at');
      if (error) throw error;

      const staff = data || [];
      if (!staff.some((s) => s.email.toLowerCase() === MASTER_EMAIL)) {
        staff.unshift({
          email: MASTER_EMAIL,
          name: 'Usuário Master · Almoxarifado e Manutenção',
          role: 'master',
          active: true,
          added_at: new Date().toISOString(),
        });
      }

      return res.status(200).json({
        staff: staff.map((s) => ({
          email: s.email,
          name: s.name,
          role: s.role,
          active: s.active,
          addedAt: s.added_at,
        })),
      });
    }

    if (req.method === 'POST') {
      const email = clean(req.body?.email, 160).toLowerCase();
      const name = clean(req.body?.name, 120) || email.split('@')[0];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Informe um e-mail válido.' });
      }

      const { error } = await db
        .from('maintenance_staff')
        .upsert(
          { email, name, role: 'technician', active: true },
          { onConflict: 'email' }
        );
      if (error) throw error;

      const { data } = await db
        .from('maintenance_staff')
        .select('*')
        .order('added_at');

      return res.status(201).json({
        staff: (data || []).map((s) => ({
          email: s.email,
          name: s.name,
          role: s.role,
          active: s.active,
          addedAt: s.added_at,
        })),
      });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('[admin-staff] request failed', error);
    return res
      .status(500)
      .json({ error: 'Falha ao gerenciar a equipe técnica.' });
  }
}
