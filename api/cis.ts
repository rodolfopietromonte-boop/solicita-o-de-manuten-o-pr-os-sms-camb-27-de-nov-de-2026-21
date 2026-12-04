import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { CIDocumentData, SavedCIHistoryItem } from '../src/types/ci';
import {
  getDriveStatusSummary,
  uploadCIPdfToGoogleDrive,
  type DriveStoredConfig,
} from '../lib/googleDrive';
import {
  authorizeStaff,
  hasServerSupabaseConfig,
  supabaseRest,
} from '../lib/supabaseRest';

function mapRow(row: Record<string, any>): SavedCIHistoryItem {
  return {
    id: row.id,
    savedAt: row.saved_at,
    createdBy: row.created_by || undefined,
    pdfFileName: row.pdf_file_name || undefined,
    driveFileId: row.drive_file_id || undefined,
    driveWebViewLink: row.drive_web_view_link || undefined,
    driveStatus: row.drive_status || 'pending',
    driveError: row.drive_error || undefined,
    driveSyncedAt: row.drive_synced_at || undefined,
    data: row.payload as CIDocumentData,
  };
}

async function readDriveConfig(): Promise<DriveStoredConfig | null> {
  const query = new URLSearchParams({ select: 'config', key: 'eq.google_drive', limit: '1' });
  const rows = await supabaseRest(`app_integrations?${query.toString()}`) as Array<{ config: DriveStoredConfig }>;
  return rows[0]?.config || null;
}

async function saveRow(row: Record<string, unknown>) {
  await supabaseRest('ci_documents?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!hasServerSupabaseConfig()) {
    return res.status(503).json({ error: 'Configure as variáveis do Supabase no servidor.' });
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sessão obrigatória.' });

  try {
    const staff = await authorizeStaff(token);
    if (!staff) return res.status(403).json({ error: 'Sessão inválida ou conta sem autorização.' });

    if (req.method === 'GET') {
      const query = new URLSearchParams({ select: '*', order: 'saved_at.desc', limit: '200' });
      const rows = await supabaseRest(`ci_documents?${query.toString()}`) as Array<Record<string, any>>;
      const driveConfig = await readDriveConfig();
      return res.json({ items: rows.map(mapRow), driveStatus: getDriveStatusSummary(driveConfig) });
    }

    const data = req.body?.data as CIDocumentData | undefined;
    if (!data || typeof data !== 'object' || !data.numeroCI) {
      return res.status(400).json({ error: 'Dados da C.I. inválidos.' });
    }
    const pdfBase64 = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64.slice(0, 15_000_000) : '';
    const fileName = typeof req.body?.fileName === 'string'
      ? req.body.fileName.trim().slice(0, 200)
      : `CI_${String(data.numeroCI).replace(/[^\w-]+/g, '_')}.pdf`;

    const existingQuery = new URLSearchParams({ select: '*', numero_ci: `eq.${data.numeroCI}`, limit: '1' });
    const existingRows = await supabaseRest(`ci_documents?${existingQuery.toString()}`) as Array<Record<string, any>>;
    const existing = existingRows[0];
    const row: Record<string, any> = {
      id: existing?.id || (typeof req.body?.id === 'string' ? req.body.id.slice(0, 80) : `${Date.now()}`),
      numero_ci: String(data.numeroCI),
      saved_at: new Date().toISOString(),
      created_by: staff.email,
      pdf_file_name: fileName,
      drive_file_id: existing?.drive_file_id || null,
      drive_web_view_link: existing?.drive_web_view_link || null,
      drive_status: 'pending',
      drive_error: null,
      drive_synced_at: existing?.drive_synced_at || null,
      payload: data,
    };

    await saveRow(row);

    const driveConfig = await readDriveConfig();
    const driveStatus = getDriveStatusSummary(driveConfig);
    if (pdfBase64 && driveStatus.configured) {
      try {
        const uploaded = await uploadCIPdfToGoogleDrive({
          storedConfig: driveConfig,
          fileName,
          pdfBase64,
          existingFileId: existing?.drive_file_id,
          numeroCI: String(data.numeroCI),
          proprioPublico: String(data.proprioPublico || ''),
        });
        row.pdf_file_name = uploaded.fileName;
        row.drive_file_id = uploaded.fileId;
        row.drive_web_view_link = uploaded.webViewLink;
        row.drive_status = 'synced';
        row.drive_synced_at = new Date().toISOString();
        row.drive_error = null;
        await saveRow(row);
        if (uploaded.folderId && driveConfig && !driveConfig.folderId) {
          await supabaseRest('app_integrations?on_conflict=key', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({
              key: 'google_drive',
              config: { ...driveConfig, folderId: uploaded.folderId },
              updated_at: new Date().toISOString(),
            }),
          });
        }
      } catch (error) {
        row.drive_status = 'error';
        row.drive_error = error instanceof Error ? error.message : 'Falha ao enviar para o Google Drive.';
        await saveRow(row);
      }
    } else {
      row.drive_error = pdfBase64 ? 'Google Drive não está configurado.' : 'PDF ausente; C.I. salva sem envio ao Drive.';
      await saveRow(row);
    }

    return res.status(201).json({ item: mapRow(row), driveStatus: getDriveStatusSummary(driveConfig) });
  } catch (error) {
    console.error('[cis-api] request failed', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Falha ao processar a C.I.',
    });
  }
}
