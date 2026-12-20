import { Download } from 'lucide-react';

const WINDOWS_APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=16h6QzT3RDEgSwfTkbmyO-kXXrWO0wc34';
const ANDROID_APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=1_1z9ZlnHk7fO65NDcmbNLlX-jH64fDtz';

function WindowsIcon({ className = 'w-3.5 h-3.5 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="9.2" height="9.2" rx="0.8" />
      <rect x="12.8" y="2" width="9.2" height="9.2" rx="0.8" />
      <rect x="2" y="12.8" width="9.2" height="9.2" rx="0.8" />
      <rect x="12.8" y="12.8" width="9.2" height="9.2" rx="0.8" />
    </svg>
  );
}

function AndroidIcon({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <line
        x1="7.4"
        y1="10.1"
        x2="5.4"
        y2="6.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <line
        x1="16.6"
        y1="10.1"
        x2="18.6"
        y2="6.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2 18.5A10 10 0 0 1 22 18.5H2ZM7.75 13.4a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Zm8.5 0a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z"
      />
    </svg>
  );
}

export function TopBarAppDownloads() {
  const pillClass =
    'inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold text-xs sm:text-[13px] transition-colors whitespace-nowrap shadow-xs';

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="hidden md:inline-block text-xs text-emerald-100/90 font-medium whitespace-nowrap">
        Baixar App:
      </span>
      <a
        href={WINDOWS_APP_DOWNLOAD_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="Baixar aplicativo para Windows (Manutencao-SMS-Cambe-Setup.exe · 183 KB)"
        aria-label="Baixar aplicativo para Windows (.exe)"
        className={pillClass}
      >
        <WindowsIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span>Windows</span>
      </a>
      <a
        href={ANDROID_APP_DOWNLOAD_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="Baixar aplicativo para Android (manutencao-sms-cambe.apk · 25 KB)"
        aria-label="Baixar aplicativo para Android (.apk)"
        className={pillClass}
      >
        <AndroidIcon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
        <span>Android</span>
      </a>
    </div>
  );
}

export function AppDownloadFooter() {
  return (
    <footer className="no-print print:hidden bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-center sm:text-left min-w-0">
          <div className="text-sm font-semibold text-slate-800">
            Baixe o aplicativo oficial
          </div>
          <div className="text-xs text-slate-500">
            Divisão de Almoxarifado e Manutenção · Acesso rápido no computador ou celular
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          <a
            href={WINDOWS_APP_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Baixar instalador para Windows (Manutencao-SMS-Cambe-Setup.exe)"
            aria-label="Baixar aplicativo para Windows (.exe · 183 KB)"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0b3a63] text-white transition-colors shadow-xs whitespace-nowrap"
          >
            <WindowsIcon className="w-4 h-4 shrink-0" />
            <span className="text-left leading-tight">
              <span className="block text-xs font-semibold">Windows</span>
              <span className="block text-[11px] text-white/85">.exe · 183 KB</span>
            </span>
            <Download className="w-3.5 h-3.5 text-white/85 shrink-0 ml-0.5" aria-hidden="true" />
          </a>
          <a
            href={ANDROID_APP_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Baixar aplicativo para Android (manutencao-sms-cambe.apk)"
            aria-label="Baixar aplicativo para Android (.apk · 25 KB)"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#146C2E] hover:bg-[#0f5423] text-white transition-colors shadow-xs whitespace-nowrap"
          >
            <AndroidIcon className="w-[18px] h-[18px] shrink-0" />
            <span className="text-left leading-tight">
              <span className="block text-xs font-semibold">Android</span>
              <span className="block text-[11px] text-white/85">.apk · 25 KB</span>
            </span>
            <Download className="w-3.5 h-3.5 text-white/85 shrink-0 ml-0.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
