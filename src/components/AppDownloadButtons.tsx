import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, PlusSquare, Share, X } from 'lucide-react';

const WINDOWS_APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=16h6QzT3RDEgSwfTkbmyO-kXXrWO0wc34';
const ANDROID_APP_DOWNLOAD_URL =
  'https://drive.google.com/uc?export=download&id=1_1z9ZlnHk7fO65NDcmbNLlX-jH64fDtz';
const IOS_PROFILE_DOWNLOAD_URL = '/manutencao-sms-cambe.mobileconfig';
const PORTAL_URL = 'https://solicita-o-de-manuten-o-pr-os-sms-c.vercel.app/';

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

function AppleIcon({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function IosInstallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!open || typeof document === 'undefined') return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(PORTAL_URL);
      setCopied(true);
    } catch {
      // ignore clipboard errors
    }
  };

  return createPortal(
    <div
      className="no-print print:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden text-slate-900">
        <div className="px-5 py-4 bg-[#0f4f22] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icons/apple-touch-icon.png"
              alt="Manutenção SMS Cambé"
              className="w-10 h-10 rounded-xl border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <h2 id="ios-install-modal-title" className="font-bold text-sm sm:text-base leading-tight">
                Instalar no iPhone / iPad (iOS)
              </h2>
              <p className="text-xs text-emerald-100/90 leading-tight mt-0.5">
                Tela cheia · Gratuito e sem expiração
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de instalação iOS"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <a
            href={IOS_PROFILE_DOWNLOAD_URL}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors shadow-xs"
          >
            <AppleIcon className="w-4 h-4 shrink-0" />
            <span>Baixar Perfil iOS (.mobileconfig)</span>
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>

          <div className="bg-[#f4f7f5] border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs text-slate-700">
            <div className="font-semibold text-slate-900">
              Como instalar no iPhone ou iPad (use o Safari):
            </div>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>
                Toque em <strong>&ldquo;Baixar Perfil iOS (.mobileconfig)&rdquo;</strong> acima e confirme em <strong>Permitir</strong>.
              </li>
              <li>
                Abra os <strong>Ajustes</strong> do aparelho e toque em <strong>Perfil Baixado</strong> (ou <em>Geral → Gestão de VPN e Dispositivo</em>).
              </li>
              <li>
                Toque em <strong>Instalar</strong> e confirme sua senha. O ícone <strong>Manutenção SMS</strong> aparecerá na Tela de Início.
              </li>
            </ol>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs text-slate-700 leading-relaxed">
            <div className="font-semibold text-[#0f4f22] mb-1">
              Ou instale sem abrir os Ajustes:
            </div>
            <p className="m-0">
              No Safari, toque em
              <Share className="w-3.5 h-3.5 text-[#0F4C81] inline mx-1 -mt-0.5" aria-hidden="true" />
              <strong>Compartilhar</strong> e depois em
              <PlusSquare className="w-3.5 h-3.5 text-[#146C2E] inline mx-1 -mt-0.5" aria-hidden="true" />
              <strong>Adicionar à Tela de Início</strong>.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#146C2E]" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copiar link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function TopBarAppDownloads() {
  const [showIosModal, setShowIosModal] = useState(false);

  const pillClass =
    'inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold text-xs sm:text-[13px] transition-colors whitespace-nowrap shadow-xs';

  return (
    <>
      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden lg:inline-block text-xs text-emerald-100/90 font-medium whitespace-nowrap">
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
        <button
          type="button"
          onClick={() => setShowIosModal(true)}
          title="Instalar aplicativo no iPhone / iPad (Perfil iOS .mobileconfig)"
          aria-label="Instalar aplicativo no iPhone ou iPad (iOS)"
          className={`${pillClass} cursor-pointer`}
        >
          <AppleIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>iOS</span>
        </button>
      </div>
      <IosInstallModal open={showIosModal} onClose={() => setShowIosModal(false)} />
    </>
  );
}

export function AppDownloadFooter() {
  const [showIosModal, setShowIosModal] = useState(false);

  return (
    <>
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
            <button
              type="button"
              onClick={() => setShowIosModal(true)}
              title="Instalar aplicativo no iPhone / iPad (Perfil iOS .mobileconfig)"
              aria-label="Instalar aplicativo no iPhone ou iPad (Perfil iOS .mobileconfig)"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs whitespace-nowrap cursor-pointer"
            >
              <AppleIcon className="w-4 h-4 shrink-0" />
              <span className="text-left leading-tight">
                <span className="block text-xs font-semibold">iPhone / iPad</span>
                <span className="block text-[11px] text-white/85">iOS · .mobileconfig</span>
              </span>
              <Download className="w-3.5 h-3.5 text-white/85 shrink-0 ml-0.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
      <IosInstallModal open={showIosModal} onClose={() => setShowIosModal(false)} />
    </>
  );
}
