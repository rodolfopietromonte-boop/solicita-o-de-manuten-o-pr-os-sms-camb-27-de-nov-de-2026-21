import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { SavedCIHistoryItem } from '../../../src/types/ci';
import {
  getDriveStatusSummary,
  uploadCIPdfToGoogleDrive,
  type DriveStoredConfig,
} from '../../../lib/googleDrive';
import { authorizeStaff, hasServerSupabaseConfig, supabaseRest } from '../../../lib/supabaseRest';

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
    data: row.payload,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!hasServerSupabaseConfig()) return res.status(503).json({ error: 'Configure as variáveis do Supabase no servidor.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

  const token = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sessão obrigatória.' });

  try {
    const staff = await authorizeStaff(token);
    if (!staff) return res.status(403).json({ error: 'Sessão inválida ou conta sem autorização.' });
    const id = String(req.query.id || '').trim();
    const query = new URLSearchParams({ select: '*', id: `eq.${id}`, limit: '1' });
    const rows = await supabaseRest(`ci_documents?${query.toString()}`) as Array<Record<string, any>>;
    const row = rows[0];
    if (!row) return res.status(404).json({ error: 'C.I. não encontrada no histórico.' });
    const pdfBase64 = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64.slice(0, 15_000_000) : '';
    if (!pdfBase64) return res.status(400).json({ error: 'PDF não fornecido para sincronização.' });

    const configQuery = new URLSearchParams({ select: 'config', key: 'eq.google_drive', limit: '1' });
    const configRows = await supabaseRest(`app_integrations?${configQuery.toString()}`) as Array<{ config: DriveStoredConfig }>;
    const driveConfig = configRows[0]?.config || null;
    const fileName = typeof req.body?.fileName === 'string' && req.body.fileName.trim()
      ? req.body.fileName.trim().slice(0, 200)
      : row.pdf_file_name || `CI_${String(row.numero_ci || 'nova').replace(/[^\w-]+/g, '_')}.pdf`;

    try {
      const uploaded = await uploadCIPdfToGoogleDrive({
        storedConfig: driveConfig,
        fileName,
        pdfBase64,
        existingFileId: row.drive_file_id,
        numeroCI: String(row.numero_ci || ''),
        proprioPublico: String(row.payload?.proprioPublico || ''),
      });
      const updates = {
        pdf_file_name: uploaded.fileName,
        drive_file_id: uploaded.fileId,
        drive_web_view_link: uploaded.webViewLink,
        drive_status: 'synced',
        drive_synced_at: new Date().toISOString(),
        drive_error: null,
      };
      await supabaseRest(`ci_documents?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(updates),
      });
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
      return res.json({
        item: mapRow({ ...row, ...updates }),
        driveStatus: getDriveStatusSummary(driveConfig),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao enviar para o Google Drive.';
      const updates = { drive_status: 'error', drive_error: message };
      await supabaseRest(`ci_documents?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(updates),
      });
      return res.status(502).json({
        error: message,
        item: mapRow({ ...row, ...updates }),
        driveStatus: getDriveStatusSummary(driveConfig),
      });
    }
  } catch (error) {
    console.error('[ci-drive-sync-api] request failed', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Falha ao sincronizar a C.I.' });
  }
}
