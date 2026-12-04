import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  FileDown,
  Loader2,
  Printer,
  Settings2,
} from 'lucide-react';
import type { CIDocumentData, PublicUnit, SavedCIHistoryItem } from '../types/ci';
import {
  DEFAULT_CAMBE_UNITS,
  createBlankCIData,
  createDefaultCIData,
  formatCambéDate,
  incrementCINumber,
} from '../data/cambeUnits';
import { useAuth } from '../contexts/AuthContext';
import { CIForm } from './CIForm';
import { DocumentPreview } from './DocumentPreview';
import { UnitsManager } from './UnitsManager';
import { HistoryView } from './HistoryView';
import { generateCIPDF } from '../utils/ciPdfGenerator';

const STORAGE_UNITS_KEY = 'cambe_saude_units_v3';
const STORAGE_HISTORY_KEY = 'cambe_saude_ci_history_v1';
const STORAGE_LAST_NUM_KEY = 'cambe_saude_last_ci_number_v1';

type CINavigationTab = 'editor' | 'units' | 'history';

interface DriveStatusSummary {
  configured: boolean;
  mode: 'oauth' | 'webhook' | 'none';
  oauthClientConfigured: boolean;
  targetEmail: string;
  connectedEmail: string | null;
  folderName: string;
  folderId: string | null;
  hasWebhook: boolean;
}

interface SyncNotice {
  type: 'success' | 'warning' | 'error';
  message: string;
  link?: string;
}

const DEFAULT_DRIVE_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycby5-dJeKQAHopxXzmN4MYG_04HaBAx1cqEHFAjnrKiQcTAwGvpGshicO30rGKHZXzrM/exec';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    if (!data.fileName || !data.pdfBase64) throw new Error('Informe fileName e pdfBase64.');
    var folderName = data.folderName || 'CIs - Central de Manutenção (Cambé)';
    var folders = DriveApp.getFoldersByName(folderName);
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
    var bytes = Utilities.base64Decode(data.pdfBase64);
    var file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', data.fileName));
    return json({ ok: true, fileId: file.getId(), fileName: file.getName(), webViewLink: file.getUrl(), folderId: folder.getId() });
  } catch (error) {
    return json({ error: error.message || String(error) });
  }
}
function doGet() { return json({ ok: true, service: 'CI Google Drive connector' }); }
function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}`;

function readStored<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function withoutLegacyPhotos(data: CIDocumentData): CIDocumentData {
  const cleanData = { ...data } as CIDocumentData & { anexosImagens?: unknown };
  delete cleanData.anexosImagens;
  return cleanData;
}

export function CIWorkspace() {
  const { getIdToken, staffProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<CINavigationTab>('editor');
  const [previewPage, setPreviewPage] = useState<'all' | 1 | 2>('all');
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [syncingIds, setSyncingIds] = useState<Record<string, boolean>>({});
  const [driveStatus, setDriveStatus] = useState<DriveStatusSummary | null>(null);
  const [syncNotice, setSyncNotice] = useState<SyncNotice | null>(null);
  const [showDriveConfig, setShowDriveConfig] = useState(false);
  const [webhookInput, setWebhookInput] = useState(DEFAULT_DRIVE_WEBHOOK_URL);
  const [isSavingDriveConfig, setIsSavingDriveConfig] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const [units, setUnits] = useState<PublicUnit[]>(() => readStored(STORAGE_UNITS_KEY, DEFAULT_CAMBE_UNITS));
  const [history, setHistory] = useState<SavedCIHistoryItem[]>(() => readStored(STORAGE_HISTORY_KEY, []));
  const [ciData, setCiData] = useState<CIDocumentData>(() => {
    const lastNumber = readStored<string | null>(STORAGE_LAST_NUM_KEY, null);
    return createDefaultCIData(lastNumber ? incrementCINumber(lastNumber) : '589/2026');
  });

  const ecigaTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    try { localStorage.setItem(STORAGE_UNITS_KEY, JSON.stringify(units)); } catch { /* storage may be unavailable */ }
  }, [units]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history)); } catch { /* storage may be unavailable */ }
  }, [history]);

  const fetchServerHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/cis', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        items?: SavedCIHistoryItem[];
        driveStatus?: DriveStatusSummary;
      };
      if (json.driveStatus) {
        setDriveStatus(json.driveStatus);
      }
      if (Array.isArray(json.items)) {
        const serverItems = json.items;
        setHistory((prevLocal) => {
          const serverNums = new Set(serverItems.map((i) => i.data.numeroCI));
          const localOnly = prevLocal.filter((item) => !serverNums.has(item.data.numeroCI));
          return [...serverItems, ...localOnly].slice(0, 200);
        });
      }
    } catch {
      // Keep local history if offline
    } finally {
      setIsLoadingHistory(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void fetchServerHistory();
  }, [fetchServerHistory]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'google-drive-connected') {
        setSyncNotice({
          type: 'success',
          message: `Google Drive conectado (${event.data.email || 'rodolfopietromonte@gmail.com'}).`,
        });
        setShowDriveConfig(false);
        void fetchServerHistory();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [fetchServerHistory]);

  const saveUnit = (unit: Omit<PublicUnit, 'id'>) => {
    setUnits((previous) => {
      const existing = previous.findIndex((item) => item.name.toLowerCase() === unit.name.toLowerCase());
      if (existing < 0) return [{ ...unit, id: `unit-${Date.now()}` }, ...previous];
      const next = [...previous];
      next[existing] = { ...next[existing], ...unit };
      return next;
    });
  };

  const handleDownload = async (data = ciData) => {
    data = withoutLegacyPhotos(data);
    setIsGeneratingPDF(true);
    setSyncNotice(null);
    try {
      const { fileName, base64 } = await generateCIPDF(data, { download: true });
      try { localStorage.setItem(STORAGE_LAST_NUM_KEY, data.numeroCI); } catch { /* storage may be unavailable */ }

      const token = await getIdToken();
      let serverSaveError = '';
      if (token) {
        const res = await fetch('/api/cis', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ data, pdfBase64: base64, fileName }),
        });

        if (res.ok) {
          const json = (await res.json()) as {
            item: SavedCIHistoryItem;
            driveStatus?: DriveStatusSummary;
          };
          if (json.driveStatus) setDriveStatus(json.driveStatus);
          const savedItem = json.item;
          setHistory((previous) =>
            [savedItem, ...previous.filter((item) => item.id !== savedItem.id && item.data.numeroCI !== data.numeroCI)].slice(0, 200)
          );

          if (savedItem.driveStatus === 'synced' && savedItem.driveWebViewLink) {
            setSyncNotice({
              type: 'success',
              message: `C.I. ${data.numeroCI} salva no histórico e enviada ao Google Drive!`,
              link: savedItem.driveWebViewLink,
            });
          } else if (savedItem.driveStatus === 'error') {
            setSyncNotice({
              type: 'warning',
              message: `C.I. ${data.numeroCI} salva no histórico, mas falhou ao enviar ao Google Drive: ${savedItem.driveError || 'erro desconhecido'}.`,
            });
          } else {
            setSyncNotice({
              type: 'warning',
              message: `C.I. ${data.numeroCI} salva no histórico. Conecte o Google Drive (${driveStatus?.targetEmail || 'rodolfopietromonte@gmail.com'}) para sincronizar automaticamente.`,
            });
          }
          return;
        }

        const failureBody = await res.text();
        let failureMessage = '';
        try {
          failureMessage = (JSON.parse(failureBody) as { error?: string }).error || '';
        } catch {
          failureMessage = failureBody.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 350);
        }
        serverSaveError = failureMessage || `Falha ao salvar no servidor (HTTP ${res.status}).`;
      }

      const fallbackEntry: SavedCIHistoryItem = {
        id: `${Date.now()}`,
        savedAt: new Date().toISOString(),
        pdfFileName: fileName,
        driveStatus: 'pending',
        data,
      };
      setHistory((previous) =>
        [fallbackEntry, ...previous.filter((item) => item.data.numeroCI !== data.numeroCI)].slice(0, 200)
      );
      setSyncNotice({
        type: 'warning',
        message: serverSaveError
          ? `PDF baixado e mantido neste navegador, mas não foi salvo no servidor: ${serverSaveError}`
          : 'PDF baixado e mantido no histórico deste navegador. Faça login e tente novamente para salvar no servidor e no Google Drive.',
      });
    } catch {
      setSyncNotice({ type: 'error', message: 'Não foi possível gerar ou salvar o PDF da C.I. Tente novamente.' });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleSyncItemToDrive = async (item: SavedCIHistoryItem) => {
    setSyncingIds((prev) => ({ ...prev, [item.id]: true }));
    setSyncNotice(null);
    try {
      const cleanData = withoutLegacyPhotos(item.data);
      const { fileName, base64 } = await generateCIPDF(cleanData, { download: false });
      const token = await getIdToken();
      if (!token) {
        setSyncNotice({ type: 'error', message: 'Sessão expirada. Faça login novamente.' });
        return;
      }

      const isLocalOnly = !item.driveStatus && !item.createdBy;
      const endpoint = isLocalOnly ? '/api/cis' : `/api/cis/${encodeURIComponent(item.id)}/sync-drive`;
      const bodyPayload = isLocalOnly
        ? { id: item.id, data: cleanData, pdfBase64: base64, fileName }
        : { pdfBase64: base64, fileName };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      const json = (await res.json()) as {
        item?: SavedCIHistoryItem;
        driveStatus?: DriveStatusSummary;
        error?: string;
      };
      if (json.driveStatus) setDriveStatus(json.driveStatus);

      if (json.item) {
        const updated = json.item;
        setHistory((prev) => prev.map((entry) => (entry.id === item.id || entry.data.numeroCI === updated.data.numeroCI ? updated : entry)));
      }

      if (res.ok && json.item?.driveStatus === 'synced') {
        setSyncNotice({
          type: 'success',
          message: `C.I. ${item.data.numeroCI} enviada ao Google Drive com sucesso!`,
          link: json.item.driveWebViewLink,
        });
      } else {
        setSyncNotice({
          type: 'error',
          message: json.error || json.item?.driveError || 'Não foi possível enviar para o Google Drive.',
        });
      }
    } catch {
      setSyncNotice({
        type: 'error',
        message: 'Erro de conexão ao tentar enviar o PDF para o Google Drive.',
      });
    } finally {
      setSyncingIds((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleUpdateEciga = (id: string, value: string) => {
    setHistory((previous) =>
      previous.map((item) => (item.id === id ? { ...item, data: { ...item.data, idEciga: value } } : item))
    );
    if (ecigaTimersRef.current[id]) {
      window.clearTimeout(ecigaTimersRef.current[id]);
    }
    ecigaTimersRef.current[id] = window.setTimeout(async () => {
      const token = await getIdToken();
      if (!token) return;
      await fetch(`/api/cis/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ idEciga: value }),
      }).catch(() => undefined);
    }, 500);
  };

  const handleDeleteItem = async (id: string) => {
    setHistory((previous) => previous.filter((entry) => entry.id !== id));
    const token = await getIdToken();
    if (!token) return;
    await fetch(`/api/cis/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  };

  const handleStartGoogleOAuth = async () => {
    setIsSavingDriveConfig(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/drive/oauth/start', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { authUrl?: string; error?: string };
      if (!res.ok || !json.authUrl) {
        setSyncNotice({ type: 'error', message: json.error || 'Erro ao iniciar conexão OAuth.' });
        return;
      }
      window.open(json.authUrl, 'google-drive-oauth', 'width=540,height=660');
    } finally {
      setIsSavingDriveConfig(false);
    }
  };

  const handleSaveWebhook = async () => {
    setIsSavingDriveConfig(true);
    setSyncNotice(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setSyncNotice({ type: 'error', message: 'Sessão expirada. Faça login novamente para salvar a URL.' });
        return;
      }
      const res = await fetch('/api/drive/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ webhookUrl: webhookInput.trim() }),
      });
      const responseText = await res.text();
      let json: { driveStatus?: DriveStatusSummary; error?: string } = {};
      try {
        json = JSON.parse(responseText) as typeof json;
      } catch {
        json.error = responseText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 350);
      }
      if (!res.ok) {
        setSyncNotice({ type: 'error', message: json.error || `Falha ao salvar URL (HTTP ${res.status}).` });
        return;
      }
      if (json.driveStatus) setDriveStatus(json.driveStatus);
      setShowDriveConfig(false);
      setSyncNotice({
        type: 'success',
        message: 'Conector do Google Drive salvo! As próximas C.I.s serão enviadas automaticamente.',
      });
    } catch (error) {
      setSyncNotice({
        type: 'error',
        message: error instanceof Error ? `Não foi possível salvar a URL: ${error.message}` : 'Não foi possível conectar ao servidor para salvar a URL.',
      });
    } finally {
      setIsSavingDriveConfig(false);
    }
  };

  const handleDisconnectDrive = async () => {
    setIsSavingDriveConfig(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/drive/connection', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { driveStatus?: DriveStatusSummary };
      if (json.driveStatus) setDriveStatus(json.driveStatus);
      setWebhookInput('');
      setSyncNotice({ type: 'warning', message: 'Conexão com o Google Drive removida.' });
    } finally {
      setIsSavingDriveConfig(false);
    }
  };

  const loadHistory = (item: SavedCIHistoryItem, increment = false) => {
    const next = JSON.parse(JSON.stringify(item.data)) as CIDocumentData;
    if (increment) {
      next.id = `${Date.now()}`;
      next.numeroCI = incrementCINumber(ciData.numeroCI || item.data.numeroCI);
      next.idEciga = '';
      next.dataExtenso = formatCambéDate(new Date());
    }
    setCiData(next);
    setActiveTab('editor');
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#146C2E]">Área restrita · Almoxarifado e Manutenção</p>
          <h1 className="text-lg font-bold text-slate-900">Comunicação Interna — Manutenção Predial</h1>
          <p className="mt-1 text-xs text-slate-600">Preencha, revise e gere o documento oficial de C.I.</p>
        </div>
        <button type="button" onClick={() => void handleDownload()} disabled={isGeneratingPDF} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[#146C2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f5423] disabled:opacity-60">
          {isGeneratingPDF ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
          {isGeneratingPDF ? 'Gerando e salvando...' : 'Salvar em PDF'}
        </button>
      </div>

      {/* Barra de status e configuração do Google Drive */}
      <div className="no-print rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {driveStatus?.configured ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="font-medium text-slate-800">
                  Google Drive conectado ({driveStatus.connectedEmail || driveStatus.targetEmail})
                </span>
                <span className="text-slate-500">· Pasta: {driveStatus.folderName}</span>
              </>
            ) : (
              <>
                <CloudOff className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="font-medium text-slate-800">
                  Google Drive ({driveStatus?.targetEmail || 'rodolfopietromonte@gmail.com'}) ainda não conectado
                </span>
                <span className="text-slate-500">· As C.I.s ficam salvas no histórico do sistema</span>
              </>
            )}
          </div>
          {staffProfile?.isMaster ? (
            <button
              type="button"
              onClick={() => setShowDriveConfig((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" />
              {showDriveConfig ? 'Fechar configuração' : 'Configurar Google Drive'}
            </button>
          ) : null}
        </div>

        {showDriveConfig && staffProfile?.isMaster ? (
          <div className="mt-3 border-t border-slate-200 pt-3 space-y-3 text-xs text-slate-700">
            {driveStatus?.oauthClientConfigured ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 p-3 border border-slate-200">
                <div>
                  <p className="font-semibold text-slate-900">Conexão direta via Conta Google (OAuth 2.0)</p>
                  <p className="text-slate-600">Autorize o acesso à pasta de C.I.s na conta {driveStatus.targetEmail}.</p>
                </div>
                <button
                  type="button"
                  disabled={isSavingDriveConfig}
                  onClick={() => void handleStartGoogleOAuth()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#146C2E] px-3 py-1.5 font-semibold text-white hover:bg-[#0f5423] disabled:opacity-60"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {driveStatus.mode === 'oauth' ? 'Reconectar Google Drive' : 'Conectar Google Drive'}
                </button>
              </div>
            ) : null}

            <div className="rounded-md bg-slate-50 p-3 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">Conector via Google Apps Script (sem precisar de Google Cloud)</p>
                  <p className="text-slate-600">
                    Acesse <span className="font-medium">script.google.com</span> logado em <span className="font-medium">{driveStatus?.targetEmail || 'rodolfopietromonte@gmail.com'}</span>, cole o código abaixo, publique como <span className="font-medium">App da Web (Qualquer pessoa)</span> e informe a URL:
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
                    setCopiedScript(true);
                    setTimeout(() => setCopiedScript(false), 2000);
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                >
                  {copiedScript ? 'Código copiado!' : 'Copiar código Apps Script'}
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#146C2E] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isSavingDriveConfig || !webhookInput.trim()}
                  onClick={() => void handleSaveWebhook()}
                  className="rounded-md bg-[#146C2E] px-3 py-1.5 font-semibold text-white hover:bg-[#0f5423] disabled:opacity-50"
                >
                  Salvar URL
                </button>
                {driveStatus?.configured ? (
                  <button
                    type="button"
                    disabled={isSavingDriveConfig}
                    onClick={() => void handleDisconnectDrive()}
                    className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 font-medium text-red-700 hover:bg-red-100"
                  >
                    Desconectar
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {syncNotice ? (
          <div
            className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs font-medium ${
              syncNotice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : syncNotice.type === 'warning'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            <span>{syncNotice.message}</span>
            {syncNotice.link ? (
              <a
                href={syncNotice.link}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold hover:opacity-80"
              >
                Abrir arquivo no Google Drive
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      <nav aria-label="Seções de Comunicação Interna" className="no-print flex gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1">
        {([['editor', 'Preencher C.I.'], ['units', `Unidades (${units.length})`], ['history', `Histórico (${history.length})${isLoadingHistory ? ' ...' : ''}`]] as [CINavigationTab, string][]).map(([tab, label]) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold ${activeTab === tab ? 'bg-[#146C2E] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
        ))}
      </nav>

      {activeTab === 'editor' ? (
        <>
          <div className="no-print flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-1.5 xl:hidden">
            <button type="button" onClick={() => setMobilePane('form')} className={`flex-1 rounded-md py-2 text-xs font-semibold ${mobilePane === 'form' ? 'bg-[#146C2E] text-white' : 'text-slate-700'}`}>Formulário</button>
            <button type="button" onClick={() => setMobilePane('preview')} className={`flex-1 rounded-md py-2 text-xs font-semibold ${mobilePane === 'preview' ? 'bg-[#146C2E] text-white' : 'text-slate-700'}`}>Pré-visualização</button>
          </div>
          <div className="mx-auto grid max-w-[1520px] grid-cols-1 items-start gap-6 xl:grid-cols-12">
            <div className={`no-print xl:col-span-6 ${mobilePane === 'form' ? 'block' : 'hidden xl:block'}`}>
              <CIForm
                data={ciData}
                units={units}
                onChange={setCiData}
                onSaveUnit={saveUnit}
                onNewBlank={() => setCiData(createBlankCIData(incrementCINumber(ciData.numeroCI)))}
                onLoadModelExample={() => setCiData(createDefaultCIData(ciData.numeroCI || '589/2026'))}
                onDownloadPDF={() => void handleDownload()}
                isGeneratingPDF={isGeneratingPDF}
              />
            </div>
            <div className={`print:block xl:col-span-6 xl:sticky xl:top-24 ${mobilePane === 'preview' ? 'block' : 'hidden xl:block'}`}>
              <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                <div className="text-xs font-medium text-slate-700">Pré-visualização · C.I. nº <span className="font-mono-tabular font-semibold">{ciData.numeroCI}</span></div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-md bg-slate-100 p-0.5 text-xs">
                    {([['all', 'Ambas'], [1, 'Pág. 1'], [2, 'Pág. 2']] as ['all' | 1 | 2, string][]).map(([page, label]) => <button key={String(page)} type="button" onClick={() => setPreviewPage(page)} className={`rounded px-2.5 py-1 ${previewPage === page ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}>{label}</button>)}
                  </div>
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"><Printer className="h-3.5 w-3.5"/>Imprimir</button>
                </div>
              </div>
              <div className="max-h-[calc(100vh-190px)] overflow-auto rounded-lg border border-slate-300 bg-slate-200/70 p-4 print:max-h-none print:overflow-visible print:border-none print:bg-white print:p-0">
                <div className="a4-preview-scale mx-auto w-fit"><DocumentPreview data={ciData} activePage={previewPage}/></div>
              </div>
            </div>
          </div>
        </>
      ) : null}
      {activeTab === 'units' ? <div className="no-print"><UnitsManager units={units} onAddUnit={saveUnit} onDeleteUnit={(id) => setUnits((previous) => previous.filter((unit) => unit.id !== id))} onUseUnit={(unit) => { setCiData((previous) => ({ ...previous, proprioPublico: unit.name, enderecoCompleto: unit.address, responsavel: unit.defaultResponsible || previous.responsavel })); setActiveTab('editor'); }}/></div> : null}
      {activeTab === 'history' ? (
        <div className="no-print">
          <HistoryView
            history={history}
            syncingIds={syncingIds}
            onLoadItem={loadHistory}
            onDownloadItem={(item) => void handleDownload(item.data)}
            onSyncItemToDrive={(item) => void handleSyncItemToDrive(item)}
            onUpdateEciga={handleUpdateEciga}
            onDeleteItem={(id) => void handleDeleteItem(id)}
            onStartNew={() => setActiveTab('editor')}
          />
        </div>
      ) : null}
    </div>
  );
}
