import {
  BarChart3,
  FilePlus2,
  FileText,
  Lock,
  Printer,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import cabecalhoCambe from '../assets/cabecalho-cambe.png';
import { useAuth } from '../contexts/AuthContext';
import { TopBarAppDownloads } from './AppDownloadButtons';

export type WorkspaceTab = 'request' | 'status' | 'update' | 'dashboard' | 'ci' | 'print';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  totalOrders: number;
  overdueCount?: number;
  hasPrintableOrder: boolean;
  onPrintCurrent?: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  totalOrders,
  overdueCount = 0,
  hasPrintableOrder,
  onPrintCurrent,
}: TopBarProps) {
  const { staffProfile } = useAuth();

  const navBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11.5px] sm:text-[13px] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'bg-white text-[#146C2E] font-semibold shadow-xs ring-1 ring-slate-200/80'
        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 font-medium'
    }`;

  return (
    <>
      {/* Top Civic Gov Bar */}
      <div className="no-print print:hidden bg-[#0f4f22] text-white pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 text-[11px] sm:text-xs">
          <span className="font-semibold tracking-wide truncate min-w-0">
            <span className="sm:hidden">PREFEITURA DE CAMBÉ · SMS</span>
            <span className="hidden sm:inline">
              PREFEITURA DE CAMBÉ · SECRETARIA MUNICIPAL DE SAÚDE PÚBLICA
            </span>
          </span>
          <TopBarAppDownloads />
        </div>
      </div>

      {/* Official Institutional Crest */}
      <div className="no-print print:hidden border-b border-slate-100 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-center">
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
              className="w-full max-w-[460px] h-auto object-contain mx-auto block"
            />
          </a>
        </div>
      </div>

      {/* Sticky Workspace Navigation */}
      <header className="no-print print:hidden bg-white/95 backdrop-blur-sm border-b border-slate-200/90 shadow-2xs sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl overflow-x-auto no-scrollbar max-w-full"
          >
            <button
              type="button"
              onClick={() => onSelectTab('request')}
              className={navBtnClass(activeTab === 'request')}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nova Solicitação</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('status')}
              className={navBtnClass(activeTab === 'status')}
            >
              <Search className="w-3.5 h-3.5" />
              <span>
                {staffProfile?.authorized
                  ? `Consultar Status (${totalOrders})`
                  : 'Consultar Status'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('update')}
              className={navBtnClass(activeTab === 'update')}
              title={
                staffProfile?.authorized && overdueCount > 0
                  ? `${overdueCount} solicitação(ões) fora do prazo`
                  : undefined
              }
            >
              {staffProfile?.authorized ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#146C2E]" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>Atualizar Status</span>
              {staffProfile?.authorized && overdueCount > 0 ? (
                <span
                  aria-label={`${overdueCount} solicitação(ões) em atraso`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold leading-none tabular-nums shadow-xs"
                >
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
                  </span>
                  {overdueCount}
                </span>
              ) : null}
            </button>

            {staffProfile?.authorized ? (
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className={navBtnClass(activeTab === 'dashboard')}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Dashboard / Métricas</span>
              </button>
            ) : null}

            {staffProfile?.authorized ? (
              <button
                type="button"
                onClick={() => onSelectTab('ci')}
                className={navBtnClass(activeTab === 'ci')}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Projeto C.I.</span>
              </button>
            ) : null}

            {hasPrintableOrder ? (
              <button
                type="button"
                onClick={() => onSelectTab('print')}
                className={navBtnClass(activeTab === 'print')}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Impressão</span>
              </button>
            ) : null}
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            {activeTab === 'print' && onPrintCurrent ? (
              <button
                type="button"
                onClick={onPrintCurrent}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#146C2E] rounded-lg hover:bg-[#0f5423] transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Ordem</span>
              </button>
            ) : activeTab !== 'request' ? (
              <button
                type="button"
                onClick={() => onSelectTab('request')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#146C2E] rounded-lg hover:bg-[#0f5423] transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Abrir Nova OS</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>
    </>
  );
}
