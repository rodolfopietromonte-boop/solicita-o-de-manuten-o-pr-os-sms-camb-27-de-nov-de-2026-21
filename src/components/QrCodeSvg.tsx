import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  color?: string;
  className?: string;
  label?: string;
}

export function QrCodeSvg({
  value,
  size = 80,
  color = '#0f172a',
  className = '',
  label = 'QR Code do Protocolo',
}: QrCodeSvgProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: color,
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size, color]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded border border-slate-300 bg-white flex items-center justify-center text-[10px] text-slate-400 shrink-0 ${className}`}
        aria-label={label}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={label}
      className={`rounded border border-slate-300 bg-white p-0.5 shrink-0 block ${className}`}
    />
  );
}
