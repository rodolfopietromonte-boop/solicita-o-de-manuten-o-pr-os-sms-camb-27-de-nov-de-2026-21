import type { VercelRequest, VercelResponse } from '@vercel/node';
import { uploadPdfToGoogleDrive } from '../../lib/googleDrive.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const pdfBase64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64 : '';
    const documentType = body.documentType === 'os' ? 'os' : 'ci';
    const numeroCI = typeof body.numeroCI === 'string' ? body.numeroCI.trim() : '';
    const protocol = typeof body.protocol === 'string' ? body.protocol.trim() : '';
    const unit = typeof body.unit === 'string' ? body.unit.trim() : '';

    if (!fileName || !pdfBase64) {
      return res.status(400).json({ error: 'Informe fileName e pdfBase64.' });
    }

    const result = await uploadPdfToGoogleDrive({
      fileName,
      pdfBase64,
      documentType,
      numeroCI,
      protocol,
      unit,
    });

    return res.status(200).json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao enviar PDF para o Google Drive.';
    return res.status(502).json({ error: message });
  }
}
