export const DEFAULT_DRIVE_FOLDER_ID = (
  process.env.GOOGLE_DRIVE_FOLDER_ID || '1aeZVPz-WH9_GmZSqfA8-pPJs7_rsV8kY'
).trim();

export const DEFAULT_DRIVE_FOLDER_NAME = (
  process.env.GOOGLE_DRIVE_FOLDER_NAME ||
  'PDFs – Solicitações de Manutenção – Saúde de Cambé'
).trim();

export const DEFAULT_DRIVE_WEBHOOK_URL = (
  process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycby5-dJeKQAHopxXzmN4MYG_04HaBAx1cqEHFAjnrKiQcTAwGvpGshicO30rGKHZXzrM/exec'
).trim();

export interface UploadPdfParams {
  fileName: string;
  pdfBase64: string;
  documentType?: 'ci' | 'os';
  numeroCI?: string;
  protocol?: string;
  unit?: string;
  folderId?: string;
  folderName?: string;
}

export interface UploadPdfResult {
  ok: true;
  fileId: string;
  webViewLink: string;
  fileName: string;
  folderId: string;
}

export async function uploadPdfToGoogleDrive(
  params: UploadPdfParams
): Promise<UploadPdfResult> {
  const fileName = (params.fileName || '').trim();
  if (!fileName) {
    throw new Error('Nome do arquivo PDF não informado.');
  }

  const cleanBase64 = (params.pdfBase64 || '')
    .replace(/^data:application\/pdf;base64,/i, '')
    .replace(/^data:[^;]+;base64,/i, '')
    .trim();

  if (!cleanBase64) {
    throw new Error('Conteúdo PDF em base64 está vazio.');
  }

  const folderId = (params.folderId || DEFAULT_DRIVE_FOLDER_ID).trim();
  const folderName = (params.folderName || DEFAULT_DRIVE_FOLDER_NAME).trim();
  const webhookUrl = DEFAULT_DRIVE_WEBHOOK_URL;

  if (!webhookUrl) {
    throw new Error(
      'URL do conector Google Apps Script (GOOGLE_DRIVE_WEBHOOK_URL) não configurada.'
    );
  }

  const hookRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName,
      pdfBase64: cleanBase64,
      folderId,
      folderName,
      documentType: params.documentType || 'ci',
      numeroCI: params.numeroCI || '',
      protocol: params.protocol || '',
      proprioPublico: params.unit || '',
    }),
  });

  const rawText = await hookRes.text();
  let hookJson: Record<string, unknown> = {};
  try {
    hookJson = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Resposta inválida do conector Apps Script (HTTP ${hookRes.status}).`
    );
  }

  if (!hookRes.ok || hookJson.error || !hookJson.fileId) {
    throw new Error(
      String(
        hookJson.error ||
          `Falha ao salvar "${fileName}" no Google Drive (HTTP ${hookRes.status}).`
      )
    );
  }

  const fileId = String(hookJson.fileId);
  return {
    ok: true,
    fileId,
    webViewLink:
      String(hookJson.webViewLink || '') ||
      `https://drive.google.com/file/d/${fileId}/view`,
    fileName: String(hookJson.fileName || fileName),
    folderId: String(hookJson.folderId || folderId),
  };
}
