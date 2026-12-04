import type { VercelRequest, VercelResponse } from '@vercel/node';

const masterEmail = (process.env.MASTER_ADMIN_EMAIL || 'rpmonte@cambe.pr.gov.br').trim().toLowerCase();
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const authKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, any>;
  } catch {
    throw new Error(`Supabase respondeu HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  if (!supabaseUrl || !serviceKey || !authKey) {
    return res.status(503).json({ error: 'Configure SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY no ambiente da aplicação.' });
  }

  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sessão obrigatória. Entre novamente.' });

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: authKey, Authorization: `Bearer ${token}` },
    });
    const userResult = await readJson(userResponse);
    if (!userResponse.ok || !userResult.email) {
      return res.status(401).json({ error: 'Sessão inválida. Entre novamente.' });
    }

    const email = String(userResult.email).trim().toLowerCase();
    const isMaster = email === masterEmail;
    if (!isMaster) {
      const staffUrl = new URL(`${supabaseUrl}/rest/v1/maintenance_staff`);
      staffUrl.searchParams.set('select', 'active');
      staffUrl.searchParams.set('email', `eq.${email}`);
      staffUrl.searchParams.set('active', 'eq.true');
      const staffResponse = await fetch(staffUrl, {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      });
      const staff = await readJson(staffResponse);
      if (!staffResponse.ok) throw new Error(String(staff.message || 'Falha ao validar a equipe autorizada.'));
      if (!Array.isArray(staff) || staff.length === 0 || !userResult.email_confirmed_at) {
        return res.status(403).json({ error: 'Apenas a equipe autorizada pode configurar o Google Drive.' });
      }
    }

    const webhookUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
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

    const integrationsUrl = new URL(`${supabaseUrl}/rest/v1/app_integrations`);
    integrationsUrl.searchParams.set('select', 'config');
    integrationsUrl.searchParams.set('key', 'eq.google_drive');
    const readResponse = await fetch(integrationsUrl, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    const rows = await readJson(readResponse);
    if (!readResponse.ok) throw new Error(String(rows.message || 'Falha ao ler a configuração do Drive.'));
    const current = Array.isArray(rows) ? (rows[0]?.config || {}) : {};
    const nextConfig = webhookUrl
      ? { ...current, mode: 'webhook', webhookUrl, updatedAt: new Date().toISOString() }
      : { ...current, mode: undefined, webhookUrl: undefined };

    const writeUrl = new URL(`${supabaseUrl}/rest/v1/app_integrations`);
    writeUrl.searchParams.set('on_conflict', 'key');
    const writeResponse = await fetch(writeUrl, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        key: 'google_drive',
        config: nextConfig,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!writeResponse.ok) {
      const error = await readJson(writeResponse);
      throw new Error(String(error.message || error.details || 'Falha ao salvar a URL do Drive.'));
    }

    return res.json({
      driveStatus: {
        configured: Boolean(webhookUrl || current.webhookUrl),
        mode: 'webhook',
        oauthClientConfigured: false,
        targetEmail: 'rodolfopietromonte@gmail.com',
        connectedEmail: null,
        folderName: 'CIs - Central de Manutenção (Cambé)',
        folderId: null,
        hasWebhook: Boolean(webhookUrl || current.webhookUrl),
      },
    });
  } catch (error) {
    console.error('[drive-webhook-api] failed to save URL', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Falha ao salvar a URL do Google Drive.',
    });
  }
}
