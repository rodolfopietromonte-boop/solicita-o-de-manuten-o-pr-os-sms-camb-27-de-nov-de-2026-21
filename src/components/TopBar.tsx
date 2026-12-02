import { Lock, ShieldCheck } from 'lucide-react';
import cabecalhoCambe from '../assets/cabecalho-cambe.png';
import { useAuth } from '../contexts/AuthContext';

export type WorkspaceTab = 'request' | 'status' | 'update' | 'dashboard' | 'ci' | 'print';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  totalOrders: number;
  hasPrintableOrder: boolean;
  onPrintCurrent?: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  totalOrders,
  hasPrintableOrder,
  onPrintCurrent,
}: TopBarProps) {
  const { staffProfile } = useAuth();

  return (
    <div className="no-print print:hidden bg-white border-b border-slate-200">
      {/* Official Institutional Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-center">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('request');
            }}
            className="block focus:outline-none"
            aria-label="Prefeitura Municipal de Cambé - Secretaria Municipal de Saúde Pública"
          >
            <img
              src={cabecalhoCambe}
              alt="Prefeitura Municipal de Cambé - Secretaria Municipal de Saúde Pública"
              className="w-full max-w-[540px] h-auto object-contain mx-auto block"
            />
          </a>
        </div>
      </div>

      {/* Sticky Workspace Navigation */}
      <header className="bg-white/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
          <span className="hidden lg:inline-block text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0">
            Divisão de Almoxarifado e Manutenção
          </span>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-5 text-sm font-medium overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => onSelectTab('request')}
              className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'request'
                  ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Nova Solicitação
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('status')}
              className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'status'
                  ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Consultar Status ({totalOrders})
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('update')}
              className={`inline-flex items-center gap-1.5 py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'update'
                  ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {staffProfile?.authorized ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>Atualizar Status</span>
            </button>

            {staffProfile?.authorized ? (
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Dashboard / Métricas
              </button>
            ) : null}

            {staffProfile?.authorized ? (
              <button
                type="button"
                onClick={() => onSelectTab('ci')}
                className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'ci'
                    ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Projeto C.I.
              </button>
            ) : null}

            {hasPrintableOrder ? (
              <button
                type="button"
                onClick={() => onSelectTab('print')}
                className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'print'
                    ? 'border-[#0F4C81] text-[#0F4C81] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Versão para Impressão
              </button>
            ) : null}
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            {activeTab === 'print' && onPrintCurrent ? (
              <button
                type="button"
                onClick={onPrintCurrent}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Imprimir Ordem
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('request')}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Abrir Nova OS
              </button>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}
