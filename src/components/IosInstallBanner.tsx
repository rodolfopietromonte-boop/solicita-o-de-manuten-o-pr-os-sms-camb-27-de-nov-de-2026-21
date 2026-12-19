import { useEffect, useState } from 'react';
import { PlusSquare, Share, X } from 'lucide-react';

const DISMISS_KEY = 'ios_install_banner_dismissed_v1';

function isIosSafariNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  if (isStandalone) return false;
  // Hide inside Chrome/Firefox/Edge on iOS where "Add to Home Screen" differs
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isSafari;
}

export function IosInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isIosSafariNotStandalone()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }
    setVisible(true);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="status"
      className="no-print print:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pointer-events-none"
    >
      <div className="pointer-events-auto max-w-md mx-auto bg-white border border-emerald-200 shadow-lg rounded-2xl p-3.5 flex items-start gap-3">
        <img
          src="/icons/apple-touch-icon.png"
          alt="Manutenção SMS Cambé"
          className="w-10 h-10 rounded-xl shrink-0 border border-slate-200"
        />
        <div className="min-w-0 flex-1 text-xs text-slate-700 leading-relaxed">
          <div className="font-bold text-slate-900">
            Instalar no iPhone / iPad
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-1">
            <span>Toque em</span>
            <Share className="w-3.5 h-3.5 text-[#0F4C81] inline" />
            <strong>Compartilhar</strong>
            <span>e depois em</span>
            <PlusSquare className="w-3.5 h-3.5 text-[#146C2E] inline" />
            <strong>Adicionar à Tela de Início</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fechar aviso de instalação"
          className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
