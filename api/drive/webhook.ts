import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { getDriveStatusSummary, type DriveStoredConfig } from '../../lib/googleDrive';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const authKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const authClient = supabaseUrl && authKey ? createClient(supabaseUrl, authKey) : null;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  if (!db || !authClient) {
    return res.status(503).json({ error: 'Configuração Supabase ausente no servidor.' });
  }

  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sessão obrigatória.' });

  try {
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user?.email) {
      return res.status(401).json({ error: 'Sessão inválida. Entre novamente.' });
    }

    const email = authData.user.email.trim().toLowerCase();
    const isMaster = email === masterEmail;
    if (!isMaster) {
      const { data: member, error: memberError } = await db
        .from('maintenance_staff')
        .select('active')
        .eq('email', email)
        .eq('active', true)
        .maybeSingle();
      if (memberError) throw memberError;
      if (!member || !authData.user.email_confirmed_at) {
        return res.status(403).json({ error: 'Apenas a equipe autorizada pode configurar o Google Drive.' });
      }
    }

    const webhookUrl = typeof req.body?.webhookUrl === 'string'
      ? req.body.webhookUrl.trim()
      : '';
    if (webhookUrl) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(webhookUrl);
      } catch {
        return res.status(400).json({ error: 'Informe uma URL válida do Apps Script.' });
      }
      if (
        parsedUrl.protocol !== 'https:' ||
        parsedUrl.hostname !== 'script.google.com' ||
        !/^\/macros\/s\/[^/]+\/exec\/?$/.test(parsedUrl.pathname)
      ) {
        return res.status(400).json({ error: 'Use a URL publicada do Google Apps Script terminada em /macros/s/…/exec.' });
      }
    }

    const { data: currentRow, error: readError } = await db
      .from('app_integrations')
      .select('config')
      .eq('key', 'google_drive')
      .maybeSingle();
    if (readError) throw readError;
    const current = (currentRow?.config as DriveStoredConfig | undefined) || {};
    let nextConfig: DriveStoredConfig | null;

    if (!webhookUrl) {
      const remaining = { ...current };
      delete remaining.webhookUrl;
      if (remaining.mode === 'webhook') delete remaining.mode;
      nextConfig = Object.keys(remaining).length ? remaining : null;
    } else {
      nextConfig = {
        ...current,
        mode: 'webhook',
        webhookUrl,
        updatedAt: new Date().toISOString(),
      };
    }

    if (nextConfig) {
      const { error } = await db.from('app_integrations').upsert(
        { key: 'google_drive', config: nextConfig, updated_at: new Date().toISOString() },
        { onConflict: 'key' },
      );
      if (error) throw error;
    } else {
      const { error } = await db.from('app_integrations').delete().eq('key', 'google_drive');
      if (error) throw error;
    }

    return res.json({ driveStatus: getDriveStatusSummary(nextConfig) });
  } catch (error) {
    console.error('[drive-webhook-api] failed to save URL', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Falha ao salvar a URL do Google Drive.',
    });
  }
}
