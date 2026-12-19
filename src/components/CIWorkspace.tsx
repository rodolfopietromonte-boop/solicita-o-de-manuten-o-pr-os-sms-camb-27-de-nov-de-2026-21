import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FileDown,
  Loader2,
  Printer,
} from 'lucide-react';
import type { CIDocumentData, MaintenanceCategory, PublicUnit, SavedCIHistoryItem } from '../types/ci';
import type { MaintenanceOrder } from '../types/maintenance';
import {
  DEFAULT_CAMBE_UNITS,
  createBlankCIData,
  createDefaultCIData,
  formatCambéDate,
  incrementCINumber,
} from '../data/cambeUnits';
import { CIForm } from './CIForm';
import { DocumentPreview } from './DocumentPreview';
import { UnitsManager } from './UnitsManager';
import { HistoryView } from './HistoryView';
import { generateCIPDF } from '../utils/ciPdfGenerator';
import { uploadPdfToDrive } from '../utils/driveUpload';
import { useAuth } from '../contexts/AuthContext';

const DRIVE_FOLDER_ID = (import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || '').trim();
const DRIVE_FOLDER_URL = DRIVE_FOLDER_ID
  ? `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`
  : '';

const STORAGE_UNITS_KEY = 'cambe_saude_units_v3';
const STORAGE_HISTORY_KEY = 'cambe_saude_ci_history_v1';
const STORAGE_LAST_NUM_KEY = 'cambe_saude_last_ci_number_v1';

type CINavigationTab = 'editor' | 'units' | 'history';

type DriveSyncState =
  | { status: 'idle' }
  | { status: 'uploading'; fileName: string }
  | { status: 'success'; fileName: string; webViewLink: string }
  | { status: 'error'; fileName: string; message: string };

function readStored<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) as T : fallback;
  } catch {
    return fallback;
  }
}

interface CIWorkspaceProps {
  sourceOrder?: MaintenanceOrder | null;
  onClearSourceOrder?: () => void;
  onOrderUpdated?: (updated: MaintenanceOrder) => void;
}

function normalizeUnitText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findMatchingUnit(orderUnit: string, units: PublicUnit[]): PublicUnit | undefined {
  const target = normalizeUnitText(orderUnit);
  if (!target) return undefined;
  return (
    units.find((u) => normalizeUnitText(u.name) === target) ||
    units.find((u) => normalizeUnitText(u.name).includes(target)) ||
    units.find((u) => target.includes(normalizeUnitText(u.name)))
  );
}

function mapOrderToCICategories(order: MaintenanceOrder): Record<MaintenanceCategory, boolean> {
  const text = normalizeUnitText(
    `${order.buildingSpecialty || ''} ${order.title || ''} ${order.description || ''}`
  );
  const categories: Record<MaintenanceCategory, boolean> = {
    eletrica: /eletrica|iluminacao|lampada|tomada|disjuntor|quadro|energia/.test(text),
    hidrossanitaria: /hidraulica|sanitaria|vazamento|sifao|torneira|vaso|esgoto|agua|entupimento/.test(text),
    calhaCobertura: /telhado|calha|infiltracao|goteira|cobertura|rufo/.test(text),
    esquadrias: /serralheria|fechadura|porta|janela|portao|vidro|vidracaria/.test(text),
    civil: /alvenaria|piso|azulejo|forro|gesso|pintura|parede|marcenaria/.test(text),
    outro: false,
  };
  if (!Object.values(categories).some(Boolean)) {
    categories.outro = true;
  }
  return categories;
}

export function CIWorkspace({ sourceOrder, onClearSourceOrder, onOrderUpdated }: CIWorkspaceProps = {}) {
  const { getIdToken, staffProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<CINavigationTab>('editor');
  const [previewPage, setPreviewPage] = useState<'all' | 1 | 2>('all');
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [driveSync, setDriveSync] = useState<DriveSyncState>({ status: 'idle' });
  const [units, setUnits] = useState<PublicUnit[]>(() => readStored(STORAGE_UNITS_KEY, DEFAULT_CAMBE_UNITS));
  const [history, setHistory] = useState<SavedCIHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [importedProtocol, setImportedProtocol] = useState<string | null>(null);
  const linkedOrderRef = useRef<{ protocol: string; status: MaintenanceOrder['status'] } | null>(null);
  const [ciData, setCiData] = useState<CIDocumentData>(() => {
    const lastNumber = readStored<string | null>(STORAGE_LAST_NUM_KEY, null);
    return createDefaultCIData(lastNumber ? incrementCINumber(lastNumber) : '589/2026');
  });

  const [ecigaStatus, setEcigaStatus] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});

  const ecigaTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    if (!sourceOrder) return;
    const lastNumber = readStored<string | null>(STORAGE_LAST_NUM_KEY, null);
    const nextNum = lastNumber ? incrementCINumber(lastNumber) : '589/2026';
    const matched = findMatchingUnit(sourceOrder.unit, units);
    const blank = createBlankCIData(nextNum);
    const localExato = sourceOrder.referencePoint
      ? `${sourceOrder.sectorLocation} (${sourceOrder.referencePoint})`
      : sourceOrder.sectorLocation;
    const descricaoBase = (sourceOrder.description || sourceOrder.title || '').trim();
    const descricaoDetalhada = descricaoBase
      ? `${descricaoBase}\n(Ref.: Ordem de Serviço ${sourceOrder.protocol})`
      : `Referente à Ordem de Serviço ${sourceOrder.protocol}.`;

    setCiData({
      ...blank,
      dataExtenso: formatCambéDate(new Date()),
      proprioPublico: matched?.name || sourceOrder.unit,
      enderecoCompleto: matched?.address || '',
      responsavel:
        sourceOrder.localSupervisor ||
        sourceOrder.requesterName ||
        matched?.defaultResponsible ||
        '',
      localExato,
      tiposManutencao: mapOrderToCICategories(sourceOrder),
      descricaoDetalhada,
      autoDescricao: false,
    });
    setImportedProtocol(sourceOrder.protocol);
    linkedOrderRef.current = { protocol: sourceOrder.protocol, status: sourceOrder.status };
    setActiveTab('editor');
    setMobilePane('form');
    onClearSourceOrder?.();
  }, [sourceOrder, units, onClearSourceOrder]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_UNITS_KEY, JSON.stringify(units)); } catch { /* storage may be unavailable */ }
  }, [units]);

  const fetchHistory = useCallback(async () => {
    if (!staffProfile?.authorized) return;
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/cis', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setHistoryError(json.error || 'Não foi possível carregar o histórico compartilhado.');
        return;
      }

      const serverList: SavedCIHistoryItem[] = Array.isArray(json.cis) ? json.cis : [];
      setHistory(serverList);
      try {
        localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(serverList));
        if (serverList[0]?.data?.numeroCI) {
          localStorage.setItem(STORAGE_LAST_NUM_KEY, JSON.stringify(serverList[0].data.numeroCI));
        } else {
          localStorage.removeItem(STORAGE_LAST_NUM_KEY);
        }
      } catch {
        // ignore
      }
    } catch {
      setHistoryError('Falha de comunicação ao carregar o histórico compartilhado.');
    } finally {
      setIsLoadingHistory(false);
    }
  }, [getIdToken, staffProfile?.authorized]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    if (activeTab === 'history') {
      void fetchHistory();
    }
  }, [activeTab, fetchHistory]);

  const saveUnit = (unit: Omit<PublicUnit, 'id'>) => {
    setUnits((previous) => {
      const existing = previous.findIndex((item) => item.name.toLowerCase() === unit.name.toLowerCase());
      if (existing < 0) return [{ ...unit, id: `unit-${Date.now()}` }, ...previous];
      const next = [...previous];
      next[existing] = { ...next[existing], ...unit };
      return next;
    });
  };

  const handleDownload = async (data = ciData, saveLocal = true) => {
    setIsGeneratingPDF(true);
    try {
      const { fileName, pdfBase64 } = await generateCIPDF(data, { saveLocal });
      const entry: SavedCIHistoryItem = {
        id: `${Date.now()}`,
        savedAt: new Date().toISOString(),
        savedBy: staffProfile?.email,
        data,
      };
      setHistory((previous) => [entry, ...previous.filter((item) => item.data.numeroCI !== data.numeroCI)].slice(0, 500));
      try { localStorage.setItem(STORAGE_LAST_NUM_KEY, JSON.stringify(data.numeroCI)); } catch { /* storage may be unavailable */ }

      const token = await getIdToken().catch(() => null);
      try {
        if (token) {
          const saveRes = await fetch('/api/cis', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(entry),
          });
          if (saveRes.ok) {
            const saveJson = await saveRes.json();
            if (Array.isArray(saveJson.cis)) {
              setHistory(saveJson.cis);
            }
          }
        }
      } catch {
        setHistoryError('C.I. gerada localmente, mas houve falha ao sincronizar com o histórico compartilhado.');
      }

      setDriveSync({ status: 'uploading', fileName });
      try {
        const uploaded = await uploadPdfToDrive({
          fileName,
          pdfBase64,
          documentType: 'ci',
          numeroCI: data.numeroCI,
          unit: data.proprioPublico,
          token,
        });
        setDriveSync({
          status: 'success',
          fileName: uploaded.fileName,
          webViewLink: uploaded.webViewLink,
        });

        // Auto-link emitted C.I. back onto the originating OS timeline
        if (linkedOrderRef.current && token) {
          const linked = linkedOrderRef.current;
          try {
            const linkRes = await fetch(
              `/api/orders/${encodeURIComponent(linked.protocol)}/progress`,
              {
                method: 'PATCH',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  status: linked.status,
                  note: `C.I. nº ${data.numeroCI} emitida e salva no Google Drive.`,
                  actor: staffProfile?.name || 'Equipe Técnica',
                }),
              }
            );
            if (linkRes.ok) {
              const linkJson = (await linkRes.json()) as { order?: MaintenanceOrder };
              if (linkJson.order) {
                onOrderUpdated?.(linkJson.order);
              }
              linkedOrderRef.current = null;
            }
          } catch {
            // Non-blocking timeline sync
          }
        }
      } catch (err) {
        setDriveSync({
          status: 'error',
          fileName,
          message:
            err instanceof Error
              ? err.message
              : 'Erro ao enviar C.I. para o Google Drive.',
        });
      }
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const persistEcigaToServer = useCallback(
    async (id: string, value: string) => {
      setEcigaStatus((prev) => ({ ...prev, [id]: 'saving' }));
      try {
        const token = await getIdToken();
        if (!token) {
          setEcigaStatus((prev) => ({ ...prev, [id]: 'error' }));
          setHistoryError('Sessão expirada. Faça login novamente para salvar o ID ECIGA.');
          return;
        }
        const res = await fetch(`/api/cis/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ idEciga: value }),
        });
        const rawText = await res.text();
        let json: { error?: string; item?: SavedCIHistoryItem } = {};
        try {
          json = JSON.parse(rawText) as { error?: string; item?: SavedCIHistoryItem };
        } catch {
          // non-JSON response
        }
        if (!res.ok) {
          setEcigaStatus((prev) => ({ ...prev, [id]: 'error' }));
          setHistoryError(
            json.error || `Não foi possível salvar o ID ECIGA (HTTP ${res.status}).`
          );
          return;
        }
        if (json.item) {
          setHistory((previous) => {
            const next = previous.map((item) => (item.id === id ? json.item! : item));
            try {
              localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
        setHistoryError(null);
        setEcigaStatus((prev) => ({ ...prev, [id]: 'saved' }));
      } catch {
        setEcigaStatus((prev) => ({ ...prev, [id]: 'error' }));
        setHistoryError('Falha de comunicação ao salvar o ID ECIGA.');
      }
    },
    [getIdToken]
  );

  const handleUpdateEciga = (id: string, value: string, immediate = false) => {
    setHistory((previous) => {
      const next = previous.map((item) =>
        item.id === id ? { ...item, data: { ...item.data, idEciga: value } } : item
      );
      try {
        localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (ecigaTimersRef.current[id]) {
      clearTimeout(ecigaTimersRef.current[id]);
    }
    if (immediate) {
      void persistEcigaToServer(id, value);
      return;
    }
    setEcigaStatus((prev) => ({ ...prev, [id]: 'saving' }));
    ecigaTimersRef.current[id] = setTimeout(() => {
      void persistEcigaToServer(id, value);
    }, 450);
  };

  const handleDeleteHistory = async (id: string) => {
    setHistory((previous) => previous.filter((entry) => entry.id !== id));
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`/api/cis/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.cis)) {
          setHistory(json.cis);
        }
      }
    } catch {
      setHistoryError('Não foi possível excluir a C.I. do histórico compartilhado.');
      void fetchHistory();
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
          <p className="mt-1 text-xs text-slate-600">Preencha, revise e gere o documento oficial de C.I. (salvo automaticamente na pasta do Google Drive).</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownload(ciData, false)}
            disabled={isGeneratingPDF || driveSync.status === 'uploading'}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[#146C2E] bg-white px-3.5 py-2 text-xs font-semibold text-[#146C2E] hover:bg-emerald-50 disabled:opacity-60 cursor-pointer"
          >
            <CloudUpload className="h-4 w-4" />
            {driveSync.status === 'uploading' ? 'Enviando ao Drive...' : 'Enviar ao Drive'}
          </button>
          <button
            type="button"
            onClick={() => void handleDownload(ciData, true)}
            disabled={isGeneratingPDF || driveSync.status === 'uploading'}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[#146C2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f5423] disabled:opacity-60 cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            {isGeneratingPDF ? 'Gerando PDF...' : 'Salvar em PDF'}
          </button>
        </div>
      </div>

      {importedProtocol ? (
        <div
          role="status"
          className="no-print flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900"
        >
          <span>
            Dados pré-preenchidos a partir da Ordem de Serviço{' '}
            <strong className="font-mono-tabular">{importedProtocol}</strong>. Revise os campos e a ficha técnica antes de salvar o PDF.
          </span>
          <button
            type="button"
            onClick={() => setImportedProtocol(null)}
            className="shrink-0 font-semibold text-emerald-800 hover:underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      ) : null}

      {driveSync.status !== 'idle' ? (
        <div
          role="status"
          className={`no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            driveSync.status === 'uploading'
              ? 'border-blue-200 bg-blue-50 text-blue-900'
              : driveSync.status === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {driveSync.status === 'uploading' ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : driveSync.status === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>
              {driveSync.status === 'uploading'
                ? `Enviando "${driveSync.fileName}" para o Google Drive...`
                : driveSync.status === 'success'
                ? `"${driveSync.fileName}" salvo na pasta do Google Drive.`
                : `Falha ao enviar "${driveSync.fileName}" ao Google Drive: ${driveSync.message}`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {driveSync.status === 'success' ? (
              <>
                <a
                  href={driveSync.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline font-semibold"
                >
                  Abrir PDF <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {DRIVE_FOLDER_URL ? (
                <a
                  href={DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  Abrir Pasta <ExternalLink className="h-3.5 w-3.5" />
                </a>
                ) : null}
              </>
            ) : null}
            {driveSync.status === 'error' ? (
              <button
                type="button"
                onClick={() => void handleDownload(ciData, false)}
                className="underline font-semibold cursor-pointer"
              >
                Tentar novamente
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <nav aria-label="Seções de Comunicação Interna" className="no-print flex gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1">
        {([['editor', 'Preencher C.I.'], ['units', `Unidades (${units.length})`], ['history', `Histórico (${history.length})`]] as [CINavigationTab, string][]).map(([tab, label]) => (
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
      {activeTab === 'history' ? <div className="no-print"><HistoryView history={history} isLoading={isLoadingHistory} historyError={historyError} ecigaStatus={ecigaStatus} onRefresh={() => void fetchHistory()} onLoadItem={loadHistory} onDownloadItem={(item) => void handleDownload(item.data)} onUpdateEciga={handleUpdateEciga} onDeleteItem={(id) => void handleDeleteHistory(id)} onStartNew={() => setActiveTab('editor')}/></div> : null}
    </div>
  );
}
