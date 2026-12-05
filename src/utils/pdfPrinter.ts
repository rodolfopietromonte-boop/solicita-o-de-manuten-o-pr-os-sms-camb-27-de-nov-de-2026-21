import html2pdf from 'html2pdf.js';

const ISOLATED_ORDER_CSS = `
  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    background: #ffffff;
    color: #0f172a;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11px;
    line-height: 1.5;
    letter-spacing: 0.01em;
    font-kerning: none;
    font-variant-ligatures: none;
    text-rendering: optimizeLegibility;
  }

  #pdf-order-root {
    width: 744px;
    margin: 0 auto;
    background: #ffffff;
    color: #0f172a;
    padding: 18px 18px 16px;
  }

  #pdf-order-root .printable-sheet {
    width: 100%;
    max-width: none;
    margin: 0;
    padding: 0;
    border: 0;
    box-shadow: none;
  }

  .print-header,
  .print-meta-strip,
  .print-section,
  .print-field-exec,
  .print-signatures,
  .print-footer {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .no-print {
    display: none !important;
  }

  .print-header {
    padding-bottom: 10px;
    border-bottom: 2px solid #166534;
  }

  .print-official-banner {
    width: 100%;
    text-align: center;
  }

  .print-official-img {
    width: 100%;
    max-width: 520px;
    height: auto;
    display: block;
    margin: 0 auto;
  }

  .print-doc-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #cbd5e1;
  }

  .print-brand-name {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }

  .print-brand-sub {
    font-size: 10.5px;
    color: #475569;
    margin-top: 1px;
  }

  .print-proto-box {
    text-align: right;
    border: 1.5px solid #166534;
    background: #f8fafc;
    padding: 5px 12px;
    border-radius: 4px;
    flex-shrink: 0;
  }

  .print-proto-kicker {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    color: #475569;
    letter-spacing: 0.05em;
  }

  .print-proto-num {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 14px;
    font-weight: 700;
    color: #14532d;
    margin-top: 1px;
  }

  .print-meta-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 7px 10px;
    margin-top: 10px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    font-size: 10.5px;
    color: #334155;
  }

  .print-section {
    margin-top: 12px;
  }

  .print-section-title {
    font-size: 11.5px;
    font-weight: 700;
    color: #0f4c81;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 3px;
    margin-bottom: 7px;
  }

  .print-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    row-gap: 7px;
    column-gap: 12px;
  }

  .print-col-half {
    width: calc(50% - 6px);
    flex: 0 0 calc(50% - 6px);
    min-width: 0;
  }

  .print-col-full {
    width: 100%;
    flex: 0 0 100%;
    min-width: 0;
  }

  .print-kv-label {
    font-size: 9.5px;
    font-weight: 600;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .print-kv-val {
    font-size: 11px;
    font-weight: 500;
    color: #0f172a;
    border-bottom: 1px solid #e2e8f0;
    padding: 3px 0 4px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    word-break: normal;
  }

  .print-desc-title {
    display: block;
    margin: 0 0 6px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    color: #0f172a;
  }

  .print-desc-box {
    display: block;
    font-size: 11px;
    line-height: 1.5;
    color: #0f172a;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 8px 10px;
    background: #ffffff;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .print-field-exec {
    margin-top: 12px;
    border: 1px solid #94a3b8;
    border-radius: 4px;
    padding: 10px 12px;
    background: #ffffff;
  }

  .print-exec-line {
    border-bottom: 1px solid #cbd5e1;
    height: 20px;
    margin-top: 4px;
  }

  .print-checklist {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 8px;
    font-size: 10.5px;
    color: #334155;
  }

  .print-signatures {
    display: flex;
    justify-content: space-between;
    gap: 28px;
    margin-top: 18px;
  }

  .print-sig-col {
    flex: 1 1 0;
    text-align: center;
  }

  .print-sig-line {
    border-bottom: 1px solid #475569;
    height: 24px;
  }

  .print-sig-label {
    font-size: 10px;
    font-weight: 600;
    color: #334155;
    margin-top: 4px;
  }

  .print-footer {
    margin-top: 10px;
    padding-top: 6px;
    border-top: 1px solid #475569;
    text-align: center;
    font-size: 9.5px;
    color: #334155;
    line-height: 1.4;
  }
`;

async function inlineImages(root: ParentNode): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:')) return;
      try {
        const res = await fetch(src);
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(blob);
        });
        if (dataUrl) img.setAttribute('src', dataUrl);
      } catch {
        // Keep original src if fetch fails
      }
    })
  );
}

function rasterizeSvgs(root: ParentNode): void {
  root.querySelectorAll('svg').forEach((svg) => {
    try {
      const cloneSvg = svg.cloneNode(true) as SVGElement;
      const w = svg.getAttribute('width') || '40';
      const h = svg.getAttribute('height') || '40';
      cloneSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      cloneSvg.setAttribute('width', w);
      cloneSvg.setAttribute('height', h);
      const xml = new XMLSerializer().serializeToString(cloneSvg);
      const b64 = btoa(unescape(encodeURIComponent(xml)));
      const img = document.createElement('img');
      img.src = `data:image/svg+xml;base64,${b64}`;
      img.setAttribute('width', w);
      img.setAttribute('height', h);
      img.style.width = `${w}px`;
      img.style.height = `${h}px`;
      img.style.display = 'block';
      svg.replaceWith(img);
    } catch {
      // keep SVG
    }
  });
}

export async function downloadOrderPdf(
  sheetElement: HTMLElement,
  protocol: string,
  options: { saveLocal?: boolean } = {}
): Promise<{ fileName: string; pdfBase64: string }> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = '744px';
  host.style.backgroundColor = '#ffffff';

  const wrapper = document.createElement('div');
  wrapper.id = 'pdf-order-root';

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  rasterizeSvgs(clone);
  await inlineImages(clone);
  wrapper.appendChild(clone);
  host.appendChild(wrapper);
  document.body.appendChild(host);

  const fileName = `${protocol}.pdf`;

  try {
    const pdfOptions = {
      margin: [6, 6, 6, 6] as [number, number, number, number],
      filename: fileName,
      image: { type: 'jpeg' as const, quality: 0.92 },
      pagebreak: {
        mode: ['css', 'legacy'],
        avoid: [
          '.print-header',
          '.print-meta-strip',
          '.print-section',
          '.print-field-exec',
          '.print-signatures',
          '.print-footer',
        ],
      },
      html2canvas: {
        scale: 1.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: 744,
        windowWidth: 744,
        onclone: (clonedDoc: Document) => {
          clonedDoc
            .querySelectorAll('style, link[rel="stylesheet"]')
            .forEach((n) => n.remove());
          const style = clonedDoc.createElement('style');
          style.textContent = ISOLATED_ORDER_CSS;
          clonedDoc.head.appendChild(style);
        },
      },
      jsPDF: {
        unit: 'mm' as const,
        format: 'a4' as const,
        orientation: 'portrait' as const,
      },
    };

    const worker = html2pdf()
      .set(pdfOptions as never)
      .from(wrapper)
      .toPdf();

    const pdf = await worker.get('pdf');
    const dataUri = String(pdf.output('datauristring') || '');
    const commaIdx = dataUri.indexOf(',');
    const pdfBase64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : '';

    if (options.saveLocal !== false) {
      pdf.save(fileName);
    }

    return { fileName, pdfBase64 };
  } finally {
    host.remove();
  }
}
