export interface DriveUploadResponse {
  ok: true;
  fileId: string;
  webViewLink: string;
  fileName: string;
  folderId: string;
}

export async function uploadPdfToDrive(params: {
  fileName: string;
  pdfBase64: string;
  documentType: 'ci' | 'os';
  numeroCI?: string;
  protocol?: string;
  unit?: string;
  /** Token de staff (obrigatório p/ C.I.; opcional p/ PDF de OS pública). */
  token?: string | null;
}): Promise<DriveUploadResponse> {
  const { token, ...body } = params;
  const res = await fetch('/api/drive/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  const json = (await res.json().catch(() => ({}))) as Partial<
    DriveUploadResponse & { error?: string }
  >;

  if (!res.ok || !json.fileId) {
    throw new Error(
      json.error ||
        `Falha ao enviar "${params.fileName}" para o Google Drive (HTTP ${res.status}).`
    );
  }

  return json as DriveUploadResponse;
}
