const CI_DRIVE_FOLDER_NAME = 'CIs - Central de Manutenção (Cambé)';
const MAX_PDF_BYTES = 18 * 1024 * 1024;

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ error: 'Corpo da solicitação vazio.' });
    }

    const payload = JSON.parse(e.postData.contents);
    const fileName = String(payload.fileName || '').trim();
    const pdfBase64 = String(payload.pdfBase64 || '').replace(/^data:application\/pdf;[^,]+,/, '');

    if (!fileName || !pdfBase64) {
      return jsonResponse({ error: 'Informe fileName e pdfBase64.' });
    }
    if (!/\.pdf$/i.test(fileName)) {
      return jsonResponse({ error: 'O arquivo precisa ter extensão PDF.' });
    }

    const bytes = Utilities.base64Decode(pdfBase64);
    if (!bytes.length || bytes.length > MAX_PDF_BYTES) {
      return jsonResponse({ error: 'PDF vazio ou acima do limite de 18 MB.' });
    }

    const folderName = String(payload.folderName || CI_DRIVE_FOLDER_NAME).trim();
    const folder = findOrCreateFolder(folderName);
    const blob = Utilities.newBlob(bytes, 'application/pdf', fileName);
    const file = folder.createFile(blob);
    file.setDescription(
      'Comunicação Interna ' + String(payload.numeroCI || '') +
      (payload.proprioPublico ? ' - ' + String(payload.proprioPublico) : '')
    );

    return jsonResponse({
      ok: true,
      fileId: file.getId(),
      fileName: file.getName(),
      webViewLink: file.getUrl(),
      folderId: folder.getId(),
      folderName: folder.getName()
    });
  } catch (error) {
    return jsonResponse({
      error: error && error.message ? error.message : String(error)
    });
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: 'CI Google Drive connector' });
}

function findOrCreateFolder(folderName) {
  const folders = DriveApp.getFoldersByName(folderName);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
}

function jsonResponse(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
