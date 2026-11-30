import { useRef, useState } from 'react';
import { ArrowLeft, FileDown, Printer, Search } from 'lucide-react';
import type { MaintenanceOrder } from '../types/maintenance';
import { downloadOrderPdf } from '../utils/pdfPrinter';
import cabecalhoCambe from '../assets/cabecalho-cambe.png';

interface PrintableOrderViewProps {
  order: MaintenanceOrder;
  justSubmitted?: boolean;
  onGoToStatus: (protocol: string) => void;
  onCreateAnother: () => void;
}

export function PrintableOrderView({
  order,
  justSubmitted,
  onGoToStatus,
  onCreateAnother,
}: PrintableOrderViewProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isPredial = order.discipline === 'predial';

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setIsDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadOrderPdf(sheetRef.current, order.protocol);
    } catch {
      setPdfError('Não foi possível gerar o arquivo PDF. Use o botão "Imprimir OS" como alternativa.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Post-submission / Print Action Strip (Hidden on Print) */}
      <div className="no-print print:hidden max-w-[820px] mx-auto bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#0D9488] uppercase tracking-wider">
            {justSubmitted
              ? 'Solicitação registrada com sucesso'
              : 'Documento pronto para impressão'}
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            Ordem de Serviço{' '}
            <span className="font-mono-tabular text-[#0F4C81]">{order.protocol}</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Imprima em formato A4 para acompanhamento físico ou acompanhe o andamento na aba Consultar Status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir OS</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#0F4C81] bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>{isDownloadingPdf ? 'Gerando PDF...' : 'Baixar PDF (A4)'}</span>
          </button>

          <button
            type="button"
            onClick={() => onGoToStatus(order.protocol)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              <div className="print-brand-name text-[15px] font-bold text-[#0f172a] leading-tight">
                Solicitação de Manutenção — Ordem de Serviço
              </div>
              <div className="print-brand-sub text-[11.5px] text-[#475569] mt-0.5">
                {isPredial
                  ? 'Divisão de Almoxarifado e Manutenção · Infraestrutura Predial'
                  : 'Divisão de Almoxarifado e Manutenção · Equipamentos Médicos'}
              </div>
            </div>

            <div className="print-proto-box border border-[#166534] bg-[#f8fafc] rounded px-3.5 py-1.5 sm:text-right shrink-0">
              <div className="print-proto-kicker text-[9.5px] font-bold uppercase tracking-wider text-[#475569]">
                Protocolo OS
              </div>
              <div className="print-proto-num font-mono-tabular text-[15px] font-bold text-[#14532d]">
                {order.protocol}
              </div>
            </div>
          </div>
        </header>

        <div className="print-meta-strip mt-3 px-3 py-2 bg-[#f8fafc] border border-[#cbd5e1] rounded flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#334155]">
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
          <h3 className="print-section-title text-[12.5px] font-bold text-[#0F4C81] border-b border-[#cbd5e1] pb-1 mb-2.5">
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
          <h3 className="print-section-title text-[12.5px] font-bold text-[#0F4C81] border-b border-[#cbd5e1] pb-1 mb-2.5">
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
          <h3 className="print-section-title text-[12.5px] font-bold text-[#0F4C81] border-b border-[#cbd5e1] pb-1 mb-2">
            03. Descrição da Ocorrência
          </h3>
          <div className="print-desc-title text-[12.5px] font-semibold text-[#0f172a] mb-1.5">
            {order.title}
          </div>
          <div className="print-desc-box text-[12px] text-[#0f172a] border border-[#cbd5e1] rounded p-3 bg-white whitespace-pre-wrap leading-relaxed">
            {order.description}
          </div>
          {order.accessNotes ? (
            <div className="mt-2 text-[11.5px] text-[#334155]">
              <strong>Horários / Restrições de acesso:</strong> {order.accessNotes}
            </div>
          ) : null}
        </section>

        {/* Section D: Field Execution Box (For Physical Printing) */}
        <section className="print-field-exec mt-4 border border-[#94a3b8] rounded p-3.5 bg-white">
          <h3 className="print-section-title text-[12px] font-bold text-[#0F4C81] border-b border-[#cbd5e1] pb-1 mb-2">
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

        <footer className="print-footer mt-3 pt-2 border-t border-[#475569] text-center text-[10px] text-[#334155]">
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
