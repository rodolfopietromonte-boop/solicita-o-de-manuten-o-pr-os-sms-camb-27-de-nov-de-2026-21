import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';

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
    font-size: 10.5px;
    line-height: 1.4;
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
    padding: 12px 16px 10px;
  }

  #pdf-order-root .printable-sheet {
    width: 100%;
    max-width: none;
    min-height: 1046px;
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    border: 0;
    box-shadow: none;
  }

  .no-print {
    display: none !important;
  }

  .print-header {
    padding-bottom: 8px;
    border-bottom: 2px solid #146c2e;
  }

  .print-official-banner {
    width: 100%;
    text-align: center;
  }

  .print-official-img {
    width: 100%;
    max-width: 440px;
    height: auto;
    display: block;
    margin: 0 auto;
  }

  .print-doc-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid #cbd5e1;
  }

  .print-doc-bar > div:first-child {
    min-width: 0;
    flex: 1;
  }

  .print-front-badge {
    display: inline-block;
    padding: 3px 10px 8px;
    border-radius: 6px;
    font-size: 9px;
    font-weight: 700;
    line-height: 1.35;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #ffffff;
    margin-bottom: 4px;
  }

  .print-brand-name {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.2;
  }

  .print-brand-sub {
    font-size: 10px;
    color: #475569;
    margin-top: 2px;
  }

  .print-proto-box {
    display: flex;
    align-items: center;
    gap: 9px;
    text-align: left;
    border: 1.5px solid #146c2e;
    background: #f6f8f7;
    padding: 6px 10px;
    border-radius: 7px;
    flex-shrink: 0;
  }

  .print-proto-info {
    text-align: left;
  }

  .print-proto-kicker {
    font-size: 8px;
    font-weight: 700;
    text-transform: uppercase;
    color: #475569;
    letter-spacing: 0.05em;
  }

  .print-proto-num {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13.5px;
    font-weight: 800;
    color: #146c2e;
    line-height: 1.15;
    margin-top: 1px;
  }

  .print-proto-sub {
    font-size: 8.5px;
    line-height: 1.25;
    color: #475569;
    margin-top: 2px;
  }

  .print-meta-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 10px;
    margin-top: 8px;
    background: #f6f8f7;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    font-size: 10px;
    color: #334155;
  }

  .print-section {
    margin-top: 9px;
  }

  .print-section-title {
    font-size: 11px;
    font-weight: 700;
    line-height: 1.35;
    color: #146c2e;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 5px;
    margin-bottom: 5px;
  }

  .print-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    row-gap: 5px;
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
    font-size: 8.5px;
    font-weight: 600;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .print-kv-val {
    font-size: 10.5px;
    font-weight: 500;
    color: #0f172a;
    border-bottom: 1px solid #e2e8f0;
    padding: 2px 0 5px;
    line-height: 1.35;
    overflow-wrap: anywhere;
    word-break: normal;
  }

  .print-desc-title {
    display: block;
    margin: 0 0 4px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.35;
    color: #0f172a;
  }

  .print-desc-box {
    display: block;
    font-size: 10.5px;
    line-height: 1.4;
    color: #0f172a;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 6px 8px;
    background: #ffffff;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .print-access-notes {
    margin-top: 4px;
    font-size: 10px;
    color: #334155;
  }

  .print-field-exec {
    margin-top: 9px;
    margin-bottom: 12px;
    border: 1px solid #94a3b8;
    border-radius: 5px;
    padding: 8px 10px;
    background: #ffffff;
  }

  .print-exec-line {
    border-bottom: 1px solid #cbd5e1;
    height: 16px;
    margin-top: 3px;
  }

  .print-checklist {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-top: 6px;
    font-size: 10px;
    color: #334155;
  }

  .print-signatures {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    margin-top: 12px;
  }

  .print-sig-col {
    flex: 1 1 0;
    text-align: center;
  }

  .print-sig-line {
    border-bottom: 1px solid #475569;
    height: 18px;
  }

  .print-sig-label {
    font-size: 9.5px;
    font-weight: 600;
    color: #334155;
    margin-top: 3px;
  }

  .print-stub-wrap {
    margin-top: auto;
    padding-top: 10px;
    border-top: 1.5px dashed #94a3b8;
  }

  .print-stub-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: #f6f8f7;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 6px 10px;
  }

  .print-stub-left {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    flex: 1;
  }

  .print-stub-kicker {
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #146c2e;
  }

  .print-stub-title {
    font-size: 10.5px;
    font-weight: 700;
    color: #0f172a;
    margin-top: 2px;
    line-height: 1.35;
    word-break: break-word;
  }

  .print-stub-desc {
    font-size: 9.5px;
    color: #475569;
    margin-top: 2px;
    line-height: 1.35;
    word-break: break-word;
  }

  .print-stub-hint {
    font-size: 8.5px;
    color: #64748b;
    text-align: right;
    flex-shrink: 0;
    line-height: 1.25;
  }

  .print-footer {
    margin-top: 8px;
    padding-top: 5px;
    border-top: 1px solid #475569;
    text-align: center;
    font-size: 9px;
    color: #334155;
    line-height: 1.35;
  }
`;

async function inlineImages(root: ParentNode, liveRoot: ParentNode): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  const liveImgs = Array.from(liveRoot.querySelectorAll('img'));

  await Promise.all(
    imgs.map(async (img, idx) => {
      const liveImg = liveImgs[idx];
      if (liveImg && liveImg.complete && liveImg.naturalWidth > 0) {
        try {
          const c = document.createElement('canvas');
          c.width = liveImg.naturalWidth;
          c.height = liveImg.naturalHeight;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(liveImg, 0, 0);
            const pngUrl = c.toDataURL('image/png');
            img.setAttribute('src', pngUrl);
          }
        } catch {
          // Fallback to fetch below
        }
      }

      const src = img.getAttribute('src');
      if (src && !src.startsWith('data:')) {
        try {
          const res = await fetch(src);
          if (res.ok) {
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(String(reader.result || ''));
              reader.onerror = () => reject(new Error('read failed'));
              reader.readAsDataURL(blob);
            });
            if (dataUrl) img.setAttribute('src', dataUrl);
          }
        } catch {
          // Keep original src if fetch fails
        }
      }

      if (img.classList.contains('print-official-img') && liveImg?.naturalWidth) {
        const targetW = 440;
        const targetH = Math.round(targetW * (liveImg.naturalHeight / liveImg.naturalWidth));
        img.setAttribute('width', String(targetW));
        img.setAttribute('height', String(targetH));
        img.style.width = `${targetW}px`;
        img.style.height = `${targetH}px`;
      }

      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Ignore decode errors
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
  await inlineImages(clone, sheetElement);
  rasterizeSvgs(clone);
  wrapper.appendChild(clone);
  host.appendChild(wrapper);
  document.body.appendChild(host);
  await new Promise((resolve) => setTimeout(resolve, 60));

  const fileName = `${protocol}.pdf`;

  try {
    const canvasOptions = {
      margin: [0, 0, 0, 0] as [number, number, number, number],
      filename: fileName,
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 900,
        onclone: (clonedDoc: Document) => {
          clonedDoc
            .querySelectorAll('style, link[rel="stylesheet"]')
            .forEach((n) => n.remove());
          const style = clonedDoc.createElement('style');
          style.textContent = ISOLATED_ORDER_CSS;
          clonedDoc.head.appendChild(style);
        },
      },
    };

    const worker = html2pdf()
      .set(canvasOptions as never)
      .from(wrapper)
      .toCanvas();

    const canvas: HTMLCanvasElement = await worker.get('canvas');
    const imgData = canvas.toDataURL('image/jpeg', 0.94);

    // Strictly fit onto 1 single A4 portrait page (210mm x 297mm)
    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const marginX = 6;
    const marginY = 6;
    const maxW = pageWidth - marginX * 2;
    const maxH = pageHeight - marginY * 2;

    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    const drawW = canvas.width * ratio;
    const drawH = canvas.height * ratio;
    const xOffset = (pageWidth - drawW) / 2;

    pdf.addImage(imgData, 'JPEG', xOffset, marginY, drawW, drawH);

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
