import React from 'react';
import { CIDocumentData } from '../types/ci';
import { MAINTENANCE_TYPE_LABELS } from '../data/cambeUnits';

interface DocumentPreviewProps {
  data: CIDocumentData;
  activePage?: 'all' | 1 | 2;
}

function PdfCheckbox({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 mr-3 text-[11pt] leading-tight">
      <span
        className="inline-flex items-center justify-center w-[12px] h-[12px] border border-gray-800 text-[9px] font-bold leading-none select-none shrink-0"
        aria-hidden="true"
      >
        {checked ? 'X' : ''}
      </span>
      <span>{label}</span>
    </span>
  );
}

function OfficialHeader() {
  return (
    <div className="w-full mb-3">
      <img
        src="/assets/cabecalho-cambe.jpg"
        alt="Prefeitura Municipal de Cambé - Secretaria Municipal de Saúde Pública"
        className="w-full h-auto object-contain block"
        referrerPolicy="no-referrer"
      />
    </div>
  );
}

function OfficialFooter() {
  return (
    <footer className="w-full pt-4 mt-auto text-center text-[9.5pt] font-semibold text-gray-900 leading-[1.45]">
      <div>Prefeitura Municipal de Cambé · CNPJ 75.732.057/0001-84</div>
      <div>Av. Inglaterra, 1144 | Centro | Cambé – PR | CEP 86181-000 | Fone: (43) 3174-2770</div>
      <div>e-mail: manutencaosaude@cambe.pr.gov.br | site: www.cambe.pr.gov.br</div>
    </footer>
  );
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({ data, activePage = 'all' }) => {
  const showPage1 = activePage === 'all' || activePage === 1;
  const showPage2 = activePage === 'all' || activePage === 2;

  return (
    <div className="flex flex-col items-center gap-6 print:gap-0 print-only-container">
      {showPage1 && (
        <section
          aria-label="Página 1 da Comunicação Interna"
          className="a4-sheet border border-slate-300 shadow-sm print:shadow-none print:border-none"
        >
          <div>
            <OfficialHeader />

            <div className="text-right text-[10.5pt] text-gray-900 mt-1 mb-5">
              {data.dataExtenso || 'Cambé, ___ de _________ de 2026'}
            </div>

            <div className="text-center font-bold text-[11.5pt] tracking-normal text-gray-950 mb-2 uppercase">
              COMUNICAÇÃO INTERNA Nº {data.numeroCI || '___/____'}
            </div>
            {data.idEciga?.trim() ? (
              <div className="text-center text-[10pt] text-gray-900 mb-6">
                ID ECIGA: {data.idEciga}
              </div>
            ) : <div className="mb-4" />}

            <div className="text-[10.5pt] leading-[1.45] text-gray-950 mb-5">
              <div>
                <span className="font-bold">DE:</span> {data.de}
              </div>
              <div>
                <span className="font-bold">PARA:</span> {data.para}
              </div>
              <div>
                <span className="font-bold">A/C</span> {data.ac}
              </div>
            </div>

            <div className="text-[10.5pt] leading-[1.45] text-gray-950 mb-5">
              <div className="font-bold mb-0.5">Solicitação de Manutenção Predial</div>
              <div>
                <span className="font-bold">Próprio Público:</span>{' '}
                {data.proprioPublico || <span className="text-gray-400 italic">Não informado</span>}
              </div>
              <div>
                <span className="font-bold">Endereço Completo:</span>{' '}
                {data.enderecoCompleto || <span className="text-gray-400 italic">Não informado</span>}
              </div>
              <div>
                <span className="font-bold">Responsável pelo local/demanda:</span>{' '}
                {data.responsavel || <span className="text-gray-400 italic">Não informado</span>}
              </div>
            </div>

            <div className="text-[10.5pt] leading-[1.5] text-gray-950">
              <div className="font-bold mb-3">Descrição do serviço</div>

              <div className="mb-4">
                Local exato da ocorrência: {data.localExato || '________________________________'}
              </div>

              <div className="mb-3">Tipo da manutenção solicitada</div>

              <div className="mb-4 flex flex-wrap items-center gap-y-1.5">
                {MAINTENANCE_TYPE_LABELS.map((item) => (
                  <PdfCheckbox
                    key={item.key}
                    checked={Boolean(data.tiposManutencao[item.key])}
                    label={item.label}
                  />
                ))}
              </div>

              <div className="mb-3">Descrição detalhada da manutenção:</div>

              <p className="text-[11pt] leading-[1.6] text-justify whitespace-pre-line mb-5 min-h-[72px]">
                {data.descricaoDetalhada ||
                  'Descreva ou selecione um modelo automático para preencher a solicitação.'}
              </p>

              <p className="text-[11pt] leading-[1.5] mb-10">{data.fechamento}</p>
            </div>
          </div>

          <OfficialFooter />
        </section>
      )}

      {showPage2 && (
        <section
          aria-label="Página 2 - Ficha de Levantamento de Serviços"
          className="a4-sheet border border-slate-300 shadow-sm print:shadow-none print:border-none"
        >
          <div>
            <OfficialHeader />

            <div className="text-[10.5pt] font-bold text-gray-950 mt-2 mb-3">
              Ficha de Levantamento de Serviços:
            </div>

            {/* Tabela 1: Troca de Lâmpada */}
            <table className="w-full border-collapse text-[9.5pt] text-center mb-4">
              <tbody>
                <tr>
                  <td rowSpan={3} className="border border-gray-800 px-2 py-2 text-left w-[27%] align-middle">
                    Troca de Lâmpada
                  </td>
                  <td rowSpan={2} className="border border-gray-800 px-2 py-1.5 w-[11%] align-middle">
                    Quant.
                  </td>
                  <td colSpan={4} className="border border-gray-800 px-2 py-1 align-middle">
                    Tipo
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Rosca</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Tubular</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Plafon</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Outro</td>
                </tr>
                <tr className="h-[26px]">
                  <td className="border border-gray-800 px-1 py-1 font-semibold">{data.ficha.lampada.quant}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.lampada.rosca}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.lampada.tubular}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.lampada.plafon}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.lampada.outro}</td>
                </tr>
              </tbody>
            </table>

            {/* Tabela 2: Instalação Tomada/Interruptor */}
            <table className="w-full border-collapse text-[9.5pt] text-center mb-4">
              <tbody>
                <tr>
                  <td rowSpan={3} className="border border-gray-800 px-2 py-2 text-left w-[27%] align-middle">
                    <div>Instalação</div>
                    <div>Tomada/Interruptor</div>
                  </td>
                  <td rowSpan={2} className="border border-gray-800 px-2 py-1.5 w-[11%] align-middle">
                    Quant.
                  </td>
                  <td colSpan={2} className="border border-gray-800 px-2 py-1 align-middle">
                    Serviço
                  </td>
                  <td colSpan={2} className="border border-gray-800 px-2 py-1 align-middle">
                    Tipo
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Aumentar</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Substituir</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Sobrepor</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Embutir</td>
                </tr>
                <tr className="h-[26px]">
                  <td className="border border-gray-800 px-1 py-1 font-semibold">{data.ficha.tomada.quant}</td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.tomada.servico === 'aumentar' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.tomada.servico === 'substituir' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.tomada.tipo === 'sobrepor' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.tomada.tipo === 'embutir' ? 'X' : ''}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Tabela 3: Disjuntor */}
            <table className="w-full border-collapse text-[9.5pt] text-center mb-4">
              <tbody>
                <tr>
                  <td rowSpan={3} className="border border-gray-800 px-2 py-2 text-left w-[27%] align-middle">
                    Disjuntor
                  </td>
                  <td rowSpan={2} className="border border-gray-800 px-2 py-1.5 w-[11%] align-middle">
                    Quant.
                  </td>
                  <td colSpan={2} className="border border-gray-800 px-2 py-1 align-middle">
                    Serviço
                  </td>
                  <td colSpan={3} className="border border-gray-800 px-2 py-1 align-middle">
                    Capacidade
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-800 px-2 py-1 w-[14%]">Aumentar</td>
                  <td className="border border-gray-800 px-2 py-1 w-[14%]">Substituir</td>
                  <td className="border border-gray-800 px-2 py-1 w-[11%]">10A</td>
                  <td className="border border-gray-800 px-2 py-1 w-[11%]">16A</td>
                  <td className="border border-gray-800 px-2 py-1 w-[12%]">Outro</td>
                </tr>
                <tr className="h-[26px]">
                  <td className="border border-gray-800 px-1 py-1 font-semibold">{data.ficha.disjuntor.quant}</td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.disjuntor.servico === 'aumentar' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.disjuntor.servico === 'substituir' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.disjuntor.capacidade === '10A' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-bold">
                    {data.ficha.disjuntor.capacidade === '16A' ? 'X' : ''}
                  </td>
                  <td className="border border-gray-800 px-1 py-1 font-semibold">
                    {data.ficha.disjuntor.capacidade === 'outro'
                      ? data.ficha.disjuntor.capacidadeOutro || 'X'
                      : ''}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Tabela 4: Vazamento/Conserto Vaso Sanitário */}
            <table className="w-full border-collapse text-[9.5pt] text-center mb-4">
              <tbody>
                <tr>
                  <td rowSpan={3} className="border border-gray-800 px-2 py-2 text-left w-[27%] align-middle">
                    <div>Vazamento/Conserto</div>
                    <div>Vaso Sanitário</div>
                  </td>
                  <td rowSpan={2} className="border border-gray-800 px-2 py-1.5 w-[11%] align-middle">
                    Quant.
                  </td>
                  <td colSpan={3} className="border border-gray-800 px-2 py-1 align-middle">
                    Local do vazamento
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-800 px-2 py-1 w-[20.6%]">
                    <div>Válvula de</div>
                    <div>Descarga</div>
                  </td>
                  <td className="border border-gray-800 px-2 py-1 w-[20.7%]">
                    <div>Caixa</div>
                    <div>Acoplada</div>
                  </td>
                  <td className="border border-gray-800 px-2 py-1 w-[20.7%]">
                    <div>Fixação</div>
                    <div>do Vaso</div>
                  </td>
                </tr>
                <tr className="h-[26px]">
                  <td className="border border-gray-800 px-1 py-1 font-semibold">{data.ficha.vaso.quant}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.vaso.valvulaDescarga}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.vaso.caixaAcoplada}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.vaso.fixacaoVaso}</td>
                </tr>
              </tbody>
            </table>

            {/* Tabela 5: Conserto/Troca de Torneira */}
            <table className="w-full border-collapse text-[9.5pt] text-center mb-5">
              <tbody>
                <tr>
                  <td rowSpan={3} className="border border-gray-800 px-2 py-2 text-left w-[27%] align-middle">
                    <div>Conserto/Troca de</div>
                    <div>Torneira</div>
                  </td>
                  <td rowSpan={2} className="border border-gray-800 px-2 py-1.5 w-[11%] align-middle">
                    Quant.
                  </td>
                  <td colSpan={4} className="border border-gray-800 px-2 py-1 align-middle">
                    Tipo
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Pia Bancada</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Pia Parede</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Jardim</td>
                  <td className="border border-gray-800 px-2 py-1 w-[15.5%]">Lavatório</td>
                </tr>
                <tr className="h-[26px]">
                  <td className="border border-gray-800 px-1 py-1 font-semibold">{data.ficha.torneira.quant}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.torneira.piaBancada}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.torneira.piaParede}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.torneira.jardim}</td>
                  <td className="border border-gray-800 px-1 py-1">{data.ficha.torneira.lavatorio}</td>
                </tr>
              </tbody>
            </table>

            {/* Perguntas finais */}
            <div className="text-[10pt] leading-[1.65] text-gray-950 space-y-2">
              <div className="flex items-baseline gap-2">
                <span className="shrink-0">Outro tipo de serviço (descrever detalhadamente):</span>
                <span className="border-b border-gray-700 flex-1 min-h-[18px] px-1">
                  {data.ficha.outroServicoDetalhe}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <span>Este serviço já foi solicitado antes?</span>
                <PdfCheckbox checked={data.ficha.solicitadoAntes === 'nao'} label="Não" />
                <span className="inline-flex items-center gap-1.5">
                  <PdfCheckbox checked={data.ficha.solicitadoAntes === 'sim'} label="Sim, CI nº:" />
                  <span className="border-b border-gray-700 min-w-[110px] inline-block px-1">
                    {data.ficha.solicitadoAntes === 'sim' ? data.ficha.solicitadoAntesCI : ''}
                  </span>
                </span>
              </div>

              <div>
                <div>Este serviço já foi executado antes e voltou a apresentar problemas?</div>
                <div className="flex items-center flex-wrap gap-2 mt-0.5">
                  <PdfCheckbox checked={data.ficha.executadoAntesProblema === 'nao'} label="Não" />
                  <span className="inline-flex items-center gap-1.5">
                    <PdfCheckbox checked={data.ficha.executadoAntesProblema === 'sim'} label="Sim, qual data?" />
                    <span className="border-b border-gray-700 min-w-[110px] inline-block px-1">
                      {data.ficha.executadoAntesProblema === 'sim' ? data.ficha.executadoAntesData : ''}
                    </span>
                  </span>
                </div>
              </div>

              <div className="pt-4">
                <div className="font-bold mb-1">Anexos:</div>
                {data.ficha.anexosTexto && (
                  <div className="text-[9.5pt] whitespace-pre-line mb-2">{data.ficha.anexosTexto}</div>
                )}
                {data.anexosImagens.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    {data.anexosImagens.slice(0, 4).map((img) => (
                      <div key={img.id} className="border border-gray-300 p-1 text-center">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="max-h-[90px] w-full object-contain mx-auto"
                          referrerPolicy="no-referrer"
                        />
                        <div className="text-[8pt] text-gray-600 truncate mt-0.5">{img.name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-center text-[10.5pt] leading-[1.4] mt-8 mb-4">
                <div className="mx-auto mb-2 w-56 border-t border-gray-700" />
                <div className="font-bold">{data.assinanteNome}</div>
                <div>{data.assinanteCargo}</div>
              </div>
            </div>
          </div>

          <OfficialFooter />
        </section>
      )}
    </div>
  );
};
