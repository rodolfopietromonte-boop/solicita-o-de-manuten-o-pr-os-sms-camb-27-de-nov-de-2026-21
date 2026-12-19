import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  FileDown,
  Loader2,
  MessageCircle,
  Printer,
  Search,
} from 'lucide-react';
import type { MaintenanceOrder } from '../types/maintenance';
import { downloadOrderPdf } from '../utils/pdfPrinter';
import { uploadPdfToDrive } from '../utils/driveUpload';
import { buildWhatsAppShareUrl } from '../utils/share';
import cabecalhoCambe from '../assets/cabecalho-cambe.png';
import { QrCodeSvg } from './QrCodeSvg';

const DRIVE_FOLDER_ID = (import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || '').trim();
const DRIVE_FOLDER_URL = DRIVE_FOLDER_ID
  ? `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`
  : '';

interface PrintableOrderViewProps {
  order: MaintenanceOrder;
  justSubmitted?: boolean;
  onGoToStatus: (protocol: string) => void;
  onCreateAnother: () => void;
}

type DriveSyncState =
  | { status: 'idle' }
  | { status: 'uploading' }
  | { status: 'success'; webViewLink: string }
  | { status: 'error'; message: string };

export function PrintableOrderView({
  order,
  justSubmitted,
  onGoToStatus,
  onCreateAnother,
}: PrintableOrderViewProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const autoUploadedProtocolRef = useRef<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [driveSync, setDriveSync] = useState<DriveSyncState>({ status: 'idle' });
  const [copied, setCopied] = useState(false);

  const handleCopyProtocol = async () => {
    try {
      await navigator.clipboard.writeText(order.protocol);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const isPredial = order.discipline === 'predial';
  const accentColor = isPredial ? '#146C2E' : '#0f4f22';
  const qrTargetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?os=${encodeURIComponent(order.protocol)}`
      : `?os=${encodeURIComponent(order.protocol)}`;

  const generateAndUpload = useCallback(
    async (saveLocal: boolean) => {
      if (!sheetRef.current) return;
      if (saveLocal) setIsDownloadingPdf(true);
      setPdfError(null);
      setDriveSync({ status: 'uploading' });

      let fileName = `${order.protocol}.pdf`;
      let pdfBase64 = '';
      try {
        const generated = await downloadOrderPdf(
          sheetRef.current,
          order.protocol,
          { saveLocal }
        );
        fileName = generated.fileName;
        pdfBase64 = generated.pdfBase64;
      } catch {
        if (saveLocal) {
          setPdfError(
            'Não foi possível gerar o arquivo PDF. Use o botão "Imprimir OS" como alternativa.'
          );
          setIsDownloadingPdf(false);
        }
        setDriveSync({
          status: 'error',
          message: 'Falha ao gerar PDF da OS.',
        });
        return;
      } finally {
        if (saveLocal) setIsDownloadingPdf(false);
      }

      try {
        const uploaded = await uploadPdfToDrive({
          fileName,
          pdfBase64,
          documentType: 'os',
          protocol: order.protocol,
          unit: order.unit,
        });
        setDriveSync({ status: 'success', webViewLink: uploaded.webViewLink });
      } catch (err) {
        setDriveSync({
          status: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Erro ao enviar PDF da OS para o Google Drive.',
        });
      }
    },
    [order.protocol, order.unit]
  );

  useEffect(() => {
    if (!justSubmitted) return;
    if (autoUploadedProtocolRef.current === order.protocol) return;
    autoUploadedProtocolRef.current = order.protocol;

    let cancelled = false;
    let timer = 0;
    const startWhenQrReady = (attempts = 0) => {
      if (cancelled) return;
      const qrImg = sheetRef.current?.querySelector('img[alt="QR Code do Protocolo"]') as HTMLImageElement | null;
      if ((qrImg && qrImg.complete && qrImg.src.startsWith('data:image/')) || attempts >= 12) {
        void generateAndUpload(false);
        return;
      }
      timer = window.setTimeout(() => startWhenQrReady(attempts + 1), 150);
    };
    timer = window.setTimeout(() => startWhenQrReady(0), 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [justSubmitted, order.protocol, generateAndUpload]);

  const handleDownloadPdf = async () => {
    await generateAndUpload(true);
  };

  return (
    <div className="space-y-5">
      {/* Post-submission / Print Action Strip (Hidden on Print) */}
      <div className="no-print print:hidden max-w-[820px] mx-auto bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#146C2E] uppercase tracking-wider">
            {justSubmitted
              ? 'Solicitação registrada com sucesso'
              : 'Documento pronto para impressão'}
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
            <span>Ordem de Serviço</span>
            <span className="font-mono-tabular text-[#146C2E] whitespace-nowrap">{order.protocol}</span>
            <button
              type="button"
              onClick={handleCopyProtocol}
              title="Copiar número do protocolo"
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copiado!' : 'Copiar'}</span>
            </button>
            <a
              href={buildWhatsAppShareUrl(order)}
              target="_blank"
              rel="noopener noreferrer"
              title="Compartilhar resumo e link desta OS no WhatsApp"
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
            >
              <MessageCircle className="w-3 h-3" />
              <span>WhatsApp</span>
            </a>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Folha A4 com Cartão-Protocolo + QR Code e sincronização automática com o Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#146C2E] rounded-lg hover:bg-[#0f5423] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir OS</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#146C2E] bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>{isDownloadingPdf ? 'Gerando PDF...' : 'Baixar PDF (A4)'}</span>
          </button>

          <button
            type="button"
            onClick={() => void generateAndUpload(false)}
            disabled={driveSync.status === 'uploading' || isDownloadingPdf}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#146C2E] bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CloudUpload className="w-4 h-4" />
            <span>
              {driveSync.status === 'uploading' ? 'Enviando...' : 'Salvar no Drive'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onGoToStatus(order.protocol)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Consultar Status</span>
          </button>

          <button
            type="button"
            onClick={onCreateAnother}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Nova OS</span>
          </button>
        </div>
      </div>

      {driveSync.status !== 'idle' ? (
        <div
          role="status"
          className={`no-print print:hidden max-w-[820px] mx-auto flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
            driveSync.status === 'uploading'
              ? 'border-blue-200 bg-blue-50 text-blue-900'
              : driveSync.status === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {driveSync.status === 'uploading' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : driveSync.status === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>
              {driveSync.status === 'uploading'
                ? `Enviando ${order.protocol}.pdf para o Google Drive...`
                : driveSync.status === 'success'
                ? `${order.protocol}.pdf salvo na pasta do Google Drive.`
                : `Falha ao enviar para o Google Drive: ${driveSync.message}`}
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
                  Abrir PDF <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {DRIVE_FOLDER_URL ? (
                <a
                  href={DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  Abrir Pasta <ExternalLink className="w-3.5 h-3.5" />
                </a>
                ) : null}
              </>
            ) : null}
            {driveSync.status === 'error' ? (
              <button
                type="button"
                onClick={() => void generateAndUpload(false)}
                className="underline font-semibold cursor-pointer"
              >
                Tentar novamente
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {pdfError ? (
        <div
          role="alert"
          className="no-print print:hidden max-w-[820px] mx-auto text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5"
        >
          {pdfError}
        </div>
      ) : null}

      {/* Printable A4 Service Order Sheet */}
      <article
        ref={sheetRef}
        className="printable-sheet"
        aria-label={`Ordem de Serviço ${order.protocol} para impressão`}
      >
        <header className="print-header pb-3 border-b-2 border-[#166534]">
          <div className="print-official-banner">
            <img
              src={cabecalhoCambe}
              alt="Prefeitura Municipal de Cambé - Secretaria Municipal de Saúde Pública"
              className="print-official-img w-full max-w-[540px] h-auto mx-auto block"
            />
          </div>

          <div className="print-doc-bar mt-3 pt-2.5 border-t border-[#cbd5e1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div
                className="print-front-badge inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider text-white mb-1"
                style={{ backgroundColor: accentColor }}
              >
                {isPredial
                  ? 'Manutenção Predial · Infraestrutura'
                  : 'Equipamentos Médicos · Engenharia Clínica'}
              </div>
              <div className="print-brand-name text-[15px] font-bold text-[#0f172a] leading-tight">
                Solicitação de Manutenção — Ordem de Serviço
              </div>
              <div className="print-brand-sub text-[11.5px] text-[#475569] mt-0.5">
                Divisão de Almoxarifado e Manutenção · Secretaria Municipal de Saúde Pública
              </div>
            </div>

            <div
              className="print-proto-box border-2 bg-[#f6f8f7] rounded-lg px-3 py-2 flex items-center gap-2.5 shrink-0"
              style={{ borderColor: accentColor }}
            >
              <QrCodeSvg
                value={qrTargetUrl}
                size={64}
                color={accentColor}
                label={`QR Code ${order.protocol}`}
              />
              <div className="print-proto-info text-left">
                <div className="print-proto-kicker text-[9px] font-bold uppercase tracking-wider text-[#475569]">
                  Cartão-Protocolo OS
                </div>
                <div
                  className="print-proto-num font-mono-tabular text-[15px] font-extrabold leading-tight"
                  style={{ color: accentColor }}
                >
                  {order.protocol}
                </div>
                <div className="print-proto-sub text-[9.5px] text-[#475569] leading-tight mt-1">
                  Aponte a câmera:
                  <br />
                  Servidor consulta status
                  <br />
                  Técnico atualiza no local
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="print-meta-strip mt-3 px-3 py-2 bg-[#f6f8f7] border border-[#cbd5e1] rounded flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#334155]">
          <span>
            <strong>Abertura:</strong>{' '}
            <span className="font-mono-tabular">{order.createdAt}</span>
          </span>
          <span>
            <strong>Status atual:</strong> {order.status}
          </span>
          <span>
            <strong>Prioridade:</strong> {order.priority}
          </span>
        </div>

        {/* Section A: Origin & Requester */}
        <section className="print-section mt-4">
          <h3
            className="print-section-title text-[12.5px] font-bold border-b border-[#cbd5e1] pb-1 mb-2.5"
            style={{ color: accentColor }}
          >
            01. Origem e Identificação do Solicitante
          </h3>
          <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
            <div className="print-col-half">
              <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                Unidade / Estabelecimento
              </div>
              <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                {order.unit}
              </div>
            </div>

            <div className="print-col-half">
              <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                Setor / Sala / Pavimento
              </div>
              <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                {order.sectorLocation}
              </div>
            </div>

            <div className="print-col-half">
              <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                Solicitante
              </div>
              <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                {order.requesterName}
              </div>
            </div>

            <div className="print-col-half">
              <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                Contato / Ramal
              </div>
              <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                {order.requesterContact || 'Não informado'}
              </div>
            </div>

            {order.localSupervisor ? (
              <div className="print-col-full sm:col-span-2">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Responsável pelo Acompanhamento Local
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.localSupervisor}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Section B: Technical Specification */}
        <section className="print-section mt-4">
          <h3 className="print-section-title text-[12.5px] font-bold text-[#146C2E] border-b border-[#cbd5e1] pb-1 mb-2.5">
            02. Especificação Técnica ({isPredial ? 'Manutenção Predial' : 'Equipamento Médico'})
          </h3>

          {isPredial ? (
            <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Especialidade Técnica
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.buildingSpecialty}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Tipo de Intervenção
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.interventionType || 'Corretiva Programada'}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Impacto Operacional
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.operationalImpact || 'Não especificado'}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Ponto de Referência
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.referencePoint || '—'}
                </div>
              </div>
            </div>
          ) : (
            <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Equipamento
                </div>
                <div className="print-kv-val text-[12.5px] font-semibold text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  <div>{order.equipmentName}</div>
                  {order.equipmentCategory ? (
                    <div className="text-[10.5px] font-normal text-[#475569] mt-0.5">
                      {order.equipmentCategory}
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Serviço Solicitado
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.serviceType}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Fabricante / Modelo
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {[order.manufacturer, order.model].filter(Boolean).join(' · ') || 'Não informado'}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Patrimônio / Nº de Série
                </div>
                <div className="print-kv-val font-mono-tabular text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {[
                    order.assetTag ? `Pat.: ${order.assetTag}` : '',
                    order.serialNumber ? `Série: ${order.serialNumber}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Não informado'}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Condição Operacional Atual
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.equipmentCondition || 'Não informada'}
                </div>
              </div>
              <div className="print-col-half">
                <div className="print-kv-label text-[10.5px] font-semibold uppercase text-[#64748b]">
                  Equipamento Reserva na Unidade
                </div>
                <div className="print-kv-val text-[12.5px] text-[#0f172a] border-b border-[#e2e8f0] py-1">
                  {order.hasBackupUnit || 'Não informado'}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section C: Occurrence Description */}
        <section className="print-section mt-4">
          <h3 className="print-section-title text-[12.5px] font-bold text-[#146C2E] border-b border-[#cbd5e1] pb-1 mb-2">
            03. Descrição da Ocorrência
          </h3>
          <div className="print-desc-title text-[12.5px] font-semibold text-[#0f172a] mb-1.5">
            {order.title}
          </div>
          <div className="print-desc-box text-[12px] text-[#0f172a] border border-[#cbd5e1] rounded p-3 bg-white whitespace-pre-wrap leading-relaxed">
            {order.description}
          </div>
          {order.accessNotes ? (
            <div className="print-access-notes mt-2 text-[11.5px] text-[#334155]">
              <strong>Horários / Restrições de acesso:</strong> {order.accessNotes}
            </div>
          ) : null}
        </section>

        {order.photos && order.photos.length > 0 ? (
          <section className="no-print print:hidden mt-4 border border-slate-200 rounded p-3 bg-slate-50">
            <h3 className="text-[11.5px] font-bold text-[#146C2E] mb-2">
              Fotos anexadas ({order.photos.length})
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {order.photos.map((photo) => (
                <a
                  key={photo.id}
                  href={photo.dataUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-24 h-24 rounded-md overflow-hidden border border-slate-300 bg-white"
                  title={`Abrir ${photo.name}`}
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.name}
                    className="w-full h-full object-cover"
                  />
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {/* Section D: Field Execution Box (For Physical Printing) */}
        <section className="print-field-exec mt-4 border border-[#94a3b8] rounded p-3.5 bg-white">
          <h3 className="print-section-title text-[12px] font-bold text-[#146C2E] border-b border-[#cbd5e1] pb-1 mb-2">
            04. Registro de Atendimento Técnico (Preenchimento em Campo)
          </h3>

          <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] text-[#475569]">
            <div className="print-col-half">
              <span>Técnico Executor:</span>
              <div className="print-exec-line border-b border-[#cbd5e1] h-5" />
            </div>
            <div className="print-col-half">
              <span>Data / Horário de Início e Término:</span>
              <div className="print-exec-line border-b border-[#cbd5e1] h-5" />
            </div>
            <div className="print-col-full sm:col-span-2">
              <span>Diagnóstico Técnico e Peças / Materiais Utilizados:</span>
              <div className="print-exec-line border-b border-[#cbd5e1] h-6" />
              <div className="print-exec-line border-b border-[#cbd5e1] h-6" />
            </div>
          </div>

          <div className="print-checklist flex flex-wrap gap-5 mt-3 text-[11px] text-[#334155]">
            <span>
              <strong>Situação final:</strong> [ ] Concluída &nbsp; [ ] Aguardando peça &nbsp; [ ] Interditado
            </span>
            {!isPredial ? (
              <span>
                <strong>Equipamento liberado p/ uso clínico?</strong> [ ] Sim &nbsp; [ ] Não
              </span>
            ) : null}
          </div>

          <div className="print-signatures grid grid-cols-1 sm:grid-cols-2 gap-8 mt-5">
            <div className="print-sig-col text-center">
              <div className="print-sig-line border-b border-[#475569] h-7" />
              <div className="print-sig-label text-[11px] font-semibold text-[#334155] mt-1">
                Assinatura / Carimbo da Unidade Solicitante
              </div>
            </div>
            <div className="print-sig-col text-center">
              <div className="print-sig-line border-b border-[#475569] h-7" />
              <div className="print-sig-label text-[11px] font-semibold text-[#334155] mt-1">
                Assinatura do Técnico / Engenharia Responsável
              </div>
            </div>
          </div>
        </section>

        {/* Detachable Unit Stub (Canhoto com mini-QR) */}
        <div className="print-stub-wrap mt-4 pt-3 border-t-2 border-dashed border-[#cbd5e1]">
          <div className="print-stub-box flex items-center justify-between gap-3 bg-[#f6f8f7] border border-[#cbd5e1] rounded-lg p-2.5">
            <div className="print-stub-left flex items-center gap-2.5 min-w-0">
              <QrCodeSvg
                value={qrTargetUrl}
                size={46}
                color={accentColor}
                label={`Mini QR ${order.protocol}`}
              />
              <div className="min-w-0">
                <div
                  className="print-stub-kicker text-[9.5px] font-bold uppercase tracking-wider"
                  style={{ color: accentColor }}
                >
                  Canhoto da Unidade · Comprovante de Protocolo
                </div>
                <div className="print-stub-title text-[11.5px] font-bold text-[#0f172a] truncate">
                  {order.protocol} · {order.unit} ({order.sectorLocation})
                </div>
                <div className="print-stub-desc text-[10.5px] text-[#475569] truncate">
                  {order.title}
                </div>
              </div>
            </div>
            <div className="print-stub-hint hidden sm:block text-right text-[9.5px] text-[#64748b] shrink-0">
              Destaque e guarde na
              <br />
              prancheta da unidade
            </div>
          </div>
        </div>

        <footer className="print-footer mt-3 pt-2 border-t border-[#475569] text-center text-[10px] text-[#334155]">
          <div>
            <strong>Prefeitura Municipal de Cambé · CNPJ 75.732.057/0001-84</strong>
          </div>
          <div>
            <strong>Av. Inglaterra, 1144 | Centro | Cambé – PR | CEP 86181-000 | Fone: (43) 3174-0224</strong>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-3">
            <span>e-mail: saude@cambe.pr.gov.br | site: www.cambe.pr.gov.br</span>
            <span className="font-mono-tabular font-semibold">· Protocolo {order.protocol}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
