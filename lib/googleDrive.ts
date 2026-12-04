export const DEFAULT_DRIVE_ACCOUNT_EMAIL = (
  process.env.GOOGLE_DRIVE_TARGET_EMAIL || 'rodolfopietromonte@gmail.com'
).trim();

export const DEFAULT_DRIVE_FOLDER_NAME = (
  process.env.GOOGLE_DRIVE_FOLDER_NAME || 'CIs - Central de Manutenção (Cambé)'
).trim();

export const DEFAULT_DRIVE_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycby5-dJeKQAHopxXzmN4MYG_04HaBAx1cqEHFAjnrKiQcTAwGvpGshicO30rGKHZXzrM/exec';

export interface DriveStoredConfig {
  mode?: 'oauth' | 'webhook';
  refreshToken?: string;
  connectedEmail?: string;
  folderId?: string;
  folderName?: string;
  webhookUrl?: string;
  updatedAt?: string;
}

export interface DriveUploadResult {
  fileId: string;
  webViewLink: string;
  fileName: string;
  folderId?: string;
  connectedEmail?: string;
}

export interface DriveStatusSummary {
  configured: boolean;
  mode: 'oauth' | 'webhook' | 'none';
  oauthClientConfigured: boolean;
  targetEmail: string;
  connectedEmail: string | null;
  folderName: string;
  folderId: string | null;
  hasWebhook: boolean;
}

function getOAuthCredentials() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function getDriveStatusSummary(stored: DriveStoredConfig | null): DriveStatusSummary {
  const oauth = getOAuthCredentials();
  const envRefreshToken = (process.env.GOOGLE_REFRESH_TOKEN || '').trim();
  const envWebhookUrl = (process.env.GOOGLE_DRIVE_WEBHOOK_URL || '').trim();
  const envFolderId = (process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim();

  const refreshToken = stored?.refreshToken || envRefreshToken;
  const webhookUrl = stored?.webhookUrl || envWebhookUrl || DEFAULT_DRIVE_WEBHOOK_URL;
  const folderId = stored?.folderId || envFolderId || null;
  const folderName = stored?.folderName || DEFAULT_DRIVE_FOLDER_NAME;

  const hasOAuth = Boolean(oauth.configured && refreshToken);
  const hasWebhook = Boolean(webhookUrl);

  let mode: 'oauth' | 'webhook' | 'none' = 'none';
  if (hasOAuth) mode = 'oauth';
  else if (hasWebhook) mode = 'webhook';

  return {
    configured: hasOAuth || hasWebhook,
    mode,
    oauthClientConfigured: oauth.configured,
    targetEmail: DEFAULT_DRIVE_ACCOUNT_EMAIL,
    connectedEmail: stored?.connectedEmail || (hasOAuth ? DEFAULT_DRIVE_ACCOUNT_EMAIL : null),
    folderName,
    folderId,
    hasWebhook,
  };
}

export function buildGoogleOAuthUrl(redirectUri: string, state: string): string {
  const { clientId, configured } = getOAuthCredentials();
  if (!configured) {
    throw new Error(
      'GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET não estão configurados no servidor.'
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email',
    access_type: 'offline',
    prompt: 'consent',
    login_hint: DEFAULT_DRIVE_ACCOUNT_EMAIL,
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; refreshToken?: string; connectedEmail?: string }> {
  const { clientId, clientSecret, configured } = getOAuthCredentials();
  if (!configured) {
    throw new Error('Credenciais OAuth do Google não configuradas no servidor.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const data = (await res.json()) as Record<string, any>;
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || 'Falha ao autenticar com o Google Drive.'
    );
  }

  let connectedEmail: string | undefined;
  try {
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (userRes.ok) {
      const userJson = (await userRes.json()) as { email?: string };
      connectedEmail = userJson.email;
    }
  } catch {
    // Non-fatal
  }

  return {
    accessToken: String(data.access_token),
    refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
    connectedEmail,
  };
}

async function getAccessTokenFromRefreshToken(refreshToken: string): Promise<string> {
  const { clientId, clientSecret, configured } = getOAuthCredentials();
  if (!configured) {
    throw new Error('GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET não configurados.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = (await res.json()) as Record<string, any>;
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        'Token do Google Drive expirado ou revogado. Reconecte a conta.'
    );
  }

  return String(data.access_token);
}

async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  existingFolderId?: string
): Promise<string> {
  if (existingFolderId) {
    const checkRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,trashed`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (checkRes.ok) {
      const folderData = (await checkRes.json()) as { id?: string; trashed?: boolean };
      if (folderData.id && !folderData.trashed) {
        return folderData.id;
      }
    }
  }

  const escapedName = folderName.replace(/'/g, "\\'");
  const q = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (searchJson.files && searchJson.files.length > 0) {
      return searchJson.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  const createJson = (await createRes.json()) as Record<string, any>;
  if (!createRes.ok || !createJson.id) {
    throw new Error(
      createJson.error?.message || 'Não foi possível criar a pasta das CIs no Google Drive.'
    );
  }

  return String(createJson.id);
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  pdfBuffer: Buffer,
  boundary: string
): Buffer {
  const metaPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
    'utf8'
  );
  const closing = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  return Buffer.concat([metaPart, pdfBuffer, closing]);
}

export async function uploadCIPdfToGoogleDrive(params: {
  storedConfig: DriveStoredConfig | null;
  fileName: string;
  pdfBase64: string;
  existingFileId?: string | null;
  numeroCI?: string;
  proprioPublico?: string;
}): Promise<DriveUploadResult> {
  const { storedConfig, fileName, pdfBase64, existingFileId, numeroCI, proprioPublico } = params;
  const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;[^,]+,/, '');
  const pdfBuffer = Buffer.from(cleanBase64, 'base64');

  const oauth = getOAuthCredentials();
  const refreshToken =
    storedConfig?.refreshToken || (process.env.GOOGLE_REFRESH_TOKEN || '').trim();
  const folderName = storedConfig?.folderName || DEFAULT_DRIVE_FOLDER_NAME;
  const configuredFolderId =
    storedConfig?.folderId || (process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim() || undefined;

  if (oauth.configured && refreshToken) {
    const accessToken = await getAccessTokenFromRefreshToken(refreshToken);
    const folderId = await ensureDriveFolder(accessToken, folderName, configuredFolderId);
    const boundary = `cambe_ci_${Date.now()}`;

    if (existingFileId) {
      const patchBody = buildMultipartBody({ name: fileName }, pdfBuffer, boundary);
      const patchRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
          existingFileId
        )}?uploadType=multipart&fields=id,name,webViewLink`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: new Uint8Array(patchBody),
        }
      );

      if (patchRes.ok) {
        const patched = (await patchRes.json()) as Record<string, any>;
        return {
          fileId: String(patched.id),
          webViewLink:
            String(patched.webViewLink || '') ||
            `https://drive.google.com/file/d/${patched.id}/view`,
          fileName: String(patched.name || fileName),
          folderId,
          connectedEmail: storedConfig?.connectedEmail || DEFAULT_DRIVE_ACCOUNT_EMAIL,
        };
      }
    }

    const createBody = buildMultipartBody(
      {
        name: fileName,
        parents: [folderId],
        description: `Comunicação Interna ${numeroCI || ''} - ${proprioPublico || ''}`.trim(),
      },
      pdfBuffer,
      boundary
    );

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: new Uint8Array(createBody),
      }
    );

    const uploadJson = (await uploadRes.json()) as Record<string, any>;
    if (!uploadRes.ok || !uploadJson.id) {
      throw new Error(
        uploadJson.error?.message || 'Falha ao enviar o PDF para o Google Drive.'
      );
    }

    return {
      fileId: String(uploadJson.id),
      webViewLink:
        String(uploadJson.webViewLink || '') ||
        `https://drive.google.com/file/d/${uploadJson.id}/view`,
      fileName: String(uploadJson.name || fileName),
      folderId,
      connectedEmail: storedConfig?.connectedEmail || DEFAULT_DRIVE_ACCOUNT_EMAIL,
    };
  }

  const webhookUrl =
    storedConfig?.webhookUrl ||
    (process.env.GOOGLE_DRIVE_WEBHOOK_URL || '').trim() ||
    DEFAULT_DRIVE_WEBHOOK_URL;
  if (webhookUrl) {
    const hookRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName,
        pdfBase64: cleanBase64,
        folderName,
        numeroCI: numeroCI || '',
        proprioPublico: proprioPublico || '',
      }),
    });

    const rawText = await hookRes.text();
    let hookJson: Record<string, any> = {};
    try {
      hookJson = JSON.parse(rawText) as Record<string, any>;
    } catch {
      const details = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
      throw new Error(
        `Apps Script respondeu HTTP ${hookRes.status} sem JSON${details ? `: ${details}` : '.'}`
      );
    }

    if (!hookRes.ok || hookJson.error || !hookJson.fileId) {
      const details = typeof hookJson.error === 'string' ? hookJson.error : rawText.slice(0, 400);
      throw new Error(
        `Apps Script respondeu HTTP ${hookRes.status}${details ? `: ${details}` : ' sem fileId.'}`
      );
    }

    return {
      fileId: String(hookJson.fileId),
      webViewLink:
        String(hookJson.webViewLink || '') ||
        `https://drive.google.com/file/d/${hookJson.fileId}/view`,
      fileName: String(hookJson.fileName || fileName),
      folderId: hookJson.folderId ? String(hookJson.folderId) : undefined,
      connectedEmail: DEFAULT_DRIVE_ACCOUNT_EMAIL,
    };
  }

  throw new Error(
    `Google Drive (${DEFAULT_DRIVE_ACCOUNT_EMAIL}) ainda não conectado neste servidor.`
  );
}
