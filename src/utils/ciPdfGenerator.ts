import { jsPDF } from 'jspdf';
import { CIDocumentData } from '../types/ci';
import { MAINTENANCE_TYPE_LABELS } from '../data/cambeUnits';

async function loadImageAsDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Falha ao carregar imagem de cabeçalho');
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao converter imagem'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function drawFooter(doc: jsPDF) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 20, 20);
  doc.text('Av. Inglaterra, 1144 | Centro | Cambé – PR | CEP 86181-000 | Fone: (43) 3174-2770', 105, 275, {
    align: 'center',
  });
  doc.text('e-mail: manutencaosaude@cambe.pr.gov.br | site: www.cambe.pr.gov.br', 105, 281, {
    align: 'center',
  });
}

function drawSignature(doc: jsPDF, y: number, name: string, role: string) {
  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(0.25);
  doc.line(62, y, 148, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(name, 105, y + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(role, 105, y + 10, { align: 'center' });
}

function drawHeader(doc: jsPDF, headerImgDataUrl: string | null) {
  if (headerImgDataUrl) {
    // 1791x294 aspect ratio -> width 170mm => height ~27.91mm
    doc.addImage(headerImgDataUrl, 'JPEG', 20, 12, 170, 27.91);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Prefeitura Municipal de Cambé', 105, 22, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Secretaria Municipal de Saúde Pública', 105, 29, { align: 'center' });
  }
}

function drawCheckbox(doc: jsPDF, x: number, yTop: number, checked: boolean, label: string): number {
  const boxSize = 3.2;
  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.28);
  doc.rect(x, yTop, boxSize, boxSize);
  if (checked) {
    doc.setLineWidth(0.35);
    doc.line(x + 0.4, yTop + 0.4, x + boxSize - 0.4, yTop + boxSize - 0.4);
    doc.line(x + boxSize - 0.4, yTop + 0.4, x + 0.4, yTop + boxSize - 0.4);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(label, x + boxSize + 1.8, yTop + 2.8);
  return x + boxSize + 1.8 + doc.getTextWidth(label) + 4.5;
}

function drawLabelValueLine(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 5.4,
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  const labelWidth = doc.getTextWidth(label + ' ');
  doc.text(label, x, y);

  doc.setFont('helvetica', 'normal');
  const textValue = value || '-';
  const availableFirstLine = Math.max(20, maxWidth - labelWidth);
  const lines = doc.splitTextToSize(textValue, availableFirstLine) as string[];
  if (lines.length > 0) {
    doc.text(lines[0], x + labelWidth, y);
  }
  if (lines.length > 1) {
    const rest = lines.slice(1).join(' ');
    const wrappedRest = doc.splitTextToSize(rest, maxWidth) as string[];
    wrappedRest.forEach((line, idx) => {
      doc.text(line, x, y + (idx + 1) * lineHeight);
    });
    return y + (wrappedRest.length + 1) * lineHeight;
  }
  return y + lineHeight;
}

function drawCell(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string | string[],
  options?: { align?: 'left' | 'center'; bold?: boolean; fontSize?: number },
) {
  doc.setDrawColor(35, 35, 35);
  doc.setLineWidth(0.25);
  doc.rect(x, y, w, h);

  const fontSize = options?.fontSize ?? 9.5;
  doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);

  const lines = Array.isArray(text) ? text : [text];
  const lineH = fontSize * 0.4;
  const totalH = lines.length * lineH;
  const startY = y + (h - totalH) / 2 + lineH * 0.78;

  lines.forEach((line, idx) => {
    if (!line) return;
    if (options?.align === 'left') {
      doc.text(line, x + 2.5, startY + idx * lineH);
    } else {
      doc.text(line, x + w / 2, startY + idx * lineH, { align: 'center' });
    }
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface GeneratedCIPDF {
  fileName: string;
  base64: string;
}

export async function generateCIPDF(
  data: CIDocumentData,
  options?: { download?: boolean },
): Promise<GeneratedCIPDF> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  let headerImgDataUrl: string | null = null;
  try {
    headerImgDataUrl = await loadImageAsDataUrl('/assets/cabecalho-cambe.jpg');
  } catch {
    headerImgDataUrl = null;
  }

  // ==================== PÁGINA 1 ====================
  drawHeader(doc, headerImgDataUrl);

  doc.setTextColor(15, 15, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(data.dataExtenso || '', 190, 47, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(`COMUNICAÇÃO INTERNA Nº ${(data.numeroCI || '').toUpperCase()}`, 105, 59, {
    align: 'center',
  });
  if (data.idEciga?.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`ID ECIGA: ${data.idEciga}`, 105, 66, { align: 'center', maxWidth: 170 });
  }

  let y = data.idEciga?.trim() ? 79 : 73;
  y = drawLabelValueLine(doc, 'DE:', data.de, 20, y, 170, 5.2);
  y = drawLabelValueLine(doc, 'PARA:', data.para, 20, y, 170, 5.2);
  y = drawLabelValueLine(doc, 'A/C', data.ac, 20, y, 170, 5.2);

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Solicitação de Manutenção Predial', 20, y);
  y += 5.4;

  y = drawLabelValueLine(doc, 'Próprio Público:', data.proprioPublico, 20, y, 170, 5.4);
  y = drawLabelValueLine(doc, 'Endereço Completo:', data.enderecoCompleto, 20, y, 170, 5.4);
  y = drawLabelValueLine(doc, 'Responsável pelo local/demanda:', data.responsavel, 20, y, 170, 5.4);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Descrição do serviço', 20, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.text(`Local exato da ocorrência: ${data.localExato || ''}`, 20, y);
  y += 9;

  doc.text('Tipo da manutenção solicitada', 20, y);
  y += 6;

  let cbX = 20;
  MAINTENANCE_TYPE_LABELS.forEach((item) => {
    cbX = drawCheckbox(doc, cbX, y, Boolean(data.tiposManutencao[item.key]), item.label);
  });

  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('Descrição detalhada da manutenção:', 20, y);
  y += 8;

  doc.setFontSize(11);
  const descLines = doc.splitTextToSize(data.descricaoDetalhada || '', 170) as string[];
  descLines.forEach((line) => {
    doc.text(line, 20, y);
    y += 5.8;
  });

  y += 4;
  const closingLines = doc.splitTextToSize(data.fechamento || '', 170) as string[];
  closingLines.forEach((line) => {
    doc.text(line, 20, y);
    y += 5.5;
  });

  drawFooter(doc);

  // ==================== PÁGINA 2 ====================
  doc.addPage();
  drawHeader(doc, headerImgDataUrl);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Ficha de Levantamento de Serviços:', 20, 47);

  // Largura total = 170mm (x=20..190)
  // Tabela 1: Troca de Lâmpada
  let ty = 52;
  drawCell(doc, 20, ty, 46, 22, 'Troca de Lâmpada', { align: 'left' });
  drawCell(doc, 66, ty, 18, 14.5, 'Quant.');
  drawCell(doc, 84, ty, 106, 7.25, 'Tipo');
  drawCell(doc, 84, ty + 7.25, 26.5, 7.25, 'Rosca');
  drawCell(doc, 110.5, ty + 7.25, 26.5, 7.25, 'Tubular');
  drawCell(doc, 137, ty + 7.25, 26.5, 7.25, 'Plafon');
  drawCell(doc, 163.5, ty + 7.25, 26.5, 7.25, 'Outro');
  drawCell(doc, 66, ty + 14.5, 18, 7.5, data.ficha.lampada.quant, { bold: true });
  drawCell(doc, 84, ty + 14.5, 26.5, 7.5, data.ficha.lampada.rosca);
  drawCell(doc, 110.5, ty + 14.5, 26.5, 7.5, data.ficha.lampada.tubular);
  drawCell(doc, 137, ty + 14.5, 26.5, 7.5, data.ficha.lampada.plafon);
  drawCell(doc, 163.5, ty + 14.5, 26.5, 7.5, data.ficha.lampada.outro);

  // Tabela 2: Instalação Tomada/Interruptor
  ty = 80;
  drawCell(doc, 20, ty, 46, 22, ['Instalação', 'Tomada/Interruptor'], { align: 'left' });
  drawCell(doc, 66, ty, 18, 14.5, 'Quant.');
  drawCell(doc, 84, ty, 53, 7.25, 'Serviço');
  drawCell(doc, 137, ty, 53, 7.25, 'Tipo');
  drawCell(doc, 84, ty + 7.25, 26.5, 7.25, 'Aumentar');
  drawCell(doc, 110.5, ty + 7.25, 26.5, 7.25, 'Substituir');
  drawCell(doc, 137, ty + 7.25, 26.5, 7.25, 'Sobrepor');
  drawCell(doc, 163.5, ty + 7.25, 26.5, 7.25, 'Embutir');
  drawCell(doc, 66, ty + 14.5, 18, 7.5, data.ficha.tomada.quant, { bold: true });
  drawCell(doc, 84, ty + 14.5, 26.5, 7.5, data.ficha.tomada.servico === 'aumentar' ? 'X' : '', { bold: true });
  drawCell(doc, 110.5, ty + 14.5, 26.5, 7.5, data.ficha.tomada.servico === 'substituir' ? 'X' : '', { bold: true });
  drawCell(doc, 137, ty + 14.5, 26.5, 7.5, data.ficha.tomada.tipo === 'sobrepor' ? 'X' : '', { bold: true });
  drawCell(doc, 163.5, ty + 14.5, 26.5, 7.5, data.ficha.tomada.tipo === 'embutir' ? 'X' : '', { bold: true });

  // Tabela 3: Disjuntor
  ty = 108;
  drawCell(doc, 20, ty, 46, 22, 'Disjuntor', { align: 'left' });
  drawCell(doc, 66, ty, 18, 14.5, 'Quant.');
  drawCell(doc, 84, ty, 48, 7.25, 'Serviço');
  drawCell(doc, 132, ty, 58, 7.25, 'Capacidade');
  drawCell(doc, 84, ty + 7.25, 24, 7.25, 'Aumentar');
  drawCell(doc, 108, ty + 7.25, 24, 7.25, 'Substituir');
  drawCell(doc, 132, ty + 7.25, 18.5, 7.25, '10A');
  drawCell(doc, 150.5, ty + 7.25, 18.5, 7.25, '16A');
  drawCell(doc, 169, ty + 7.25, 21, 7.25, 'Outro');
  drawCell(doc, 66, ty + 14.5, 18, 7.5, data.ficha.disjuntor.quant, { bold: true });
  drawCell(doc, 84, ty + 14.5, 24, 7.5, data.ficha.disjuntor.servico === 'aumentar' ? 'X' : '', { bold: true });
  drawCell(doc, 108, ty + 14.5, 24, 7.5, data.ficha.disjuntor.servico === 'substituir' ? 'X' : '', { bold: true });
  drawCell(doc, 132, ty + 14.5, 18.5, 7.5, data.ficha.disjuntor.capacidade === '10A' ? 'X' : '', { bold: true });
  drawCell(doc, 150.5, ty + 14.5, 18.5, 7.5, data.ficha.disjuntor.capacidade === '16A' ? 'X' : '', { bold: true });
  drawCell(
    doc,
    169,
    ty + 14.5,
    21,
    7.5,
    data.ficha.disjuntor.capacidade === 'outro' ? data.ficha.disjuntor.capacidadeOutro || 'X' : '',
    { bold: true },
  );

  // Tabela 4: Vazamento/Conserto Vaso Sanitário
  ty = 136;
  drawCell(doc, 20, ty, 46, 25, ['Vazamento/Conserto', 'Vaso Sanitário'], { align: 'left' });
  drawCell(doc, 66, ty, 18, 17.5, 'Quant.');
  drawCell(doc, 84, ty, 106, 7.25, 'Local do vazamento');
  drawCell(doc, 84, ty + 7.25, 35.3, 10.25, ['Válvula de', 'Descarga']);
  drawCell(doc, 119.3, ty + 7.25, 35.3, 10.25, ['Caixa', 'Acoplada']);
  drawCell(doc, 154.6, ty + 7.25, 35.4, 10.25, ['Fixação', 'do Vaso']);
  drawCell(doc, 66, ty + 17.5, 18, 7.5, data.ficha.vaso.quant, { bold: true });
  drawCell(doc, 84, ty + 17.5, 35.3, 7.5, data.ficha.vaso.valvulaDescarga);
  drawCell(doc, 119.3, ty + 17.5, 35.3, 7.5, data.ficha.vaso.caixaAcoplada);
  drawCell(doc, 154.6, ty + 17.5, 35.4, 7.5, data.ficha.vaso.fixacaoVaso);

  // Tabela 5: Conserto/Troca de Torneira
  ty = 167;
  drawCell(doc, 20, ty, 46, 22, ['Conserto/Troca de', 'Torneira'], { align: 'left' });
  drawCell(doc, 66, ty, 18, 14.5, 'Quant.');
  drawCell(doc, 84, ty, 106, 7.25, 'Tipo');
  drawCell(doc, 84, ty + 7.25, 26.5, 7.25, 'Pia Bancada');
  drawCell(doc, 110.5, ty + 7.25, 26.5, 7.25, 'Pia Parede');
  drawCell(doc, 137, ty + 7.25, 26.5, 7.25, 'Jardim');
  drawCell(doc, 163.5, ty + 7.25, 26.5, 7.25, 'Lavatório');
  drawCell(doc, 66, ty + 14.5, 18, 7.5, data.ficha.torneira.quant, { bold: true });
  drawCell(doc, 84, ty + 14.5, 26.5, 7.5, data.ficha.torneira.piaBancada);
  drawCell(doc, 110.5, ty + 14.5, 26.5, 7.5, data.ficha.torneira.piaParede);
  drawCell(doc, 137, ty + 14.5, 26.5, 7.5, data.ficha.torneira.jardim);
  drawCell(doc, 163.5, ty + 14.5, 26.5, 7.5, data.ficha.torneira.lavatorio);

  // Perguntas finais
  let qy = 198;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const outroLabel = 'Outro tipo de serviço (descrever detalhadamente):';
  doc.text(outroLabel, 20, qy);
  const outroW = doc.getTextWidth(outroLabel) + 2;
  doc.line(20 + outroW, qy + 0.8, 190, qy + 0.8);
  if (data.ficha.outroServicoDetalhe) {
    doc.text(data.ficha.outroServicoDetalhe, 20 + outroW + 1, qy - 0.3, { maxWidth: 170 - outroW });
  }

  qy += 8;
  const solLabel = 'Este serviço já foi solicitado antes?';
  doc.text(solLabel, 20, qy);
  let sx = 20 + doc.getTextWidth(solLabel) + 3;
  sx = drawCheckbox(doc, sx, qy - 3, data.ficha.solicitadoAntes === 'nao', 'Não');
  sx = drawCheckbox(doc, sx, qy - 3, data.ficha.solicitadoAntes === 'sim', 'Sim, CI nº:');
  doc.line(sx - 2, qy + 0.8, 190, qy + 0.8);
  if (data.ficha.solicitadoAntes === 'sim' && data.ficha.solicitadoAntesCI) {
    doc.text(data.ficha.solicitadoAntesCI, sx, qy - 0.3);
  }

  qy += 8;
  doc.text('Este serviço já foi executado antes e voltou a apresentar problemas?', 20, qy);
  qy += 6.5;
  let ex = 20;
  ex = drawCheckbox(doc, ex, qy - 3, data.ficha.executadoAntesProblema === 'nao', 'Não');
  ex = drawCheckbox(doc, ex, qy - 3, data.ficha.executadoAntesProblema === 'sim', 'Sim, qual data?');
  doc.line(ex - 2, qy + 0.8, 130, qy + 0.8);
  if (data.ficha.executadoAntesProblema === 'sim' && data.ficha.executadoAntesData) {
    doc.text(data.ficha.executadoAntesData, ex, qy - 0.3);
  }

  qy += 11;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Anexos:', 20, qy);
  if (data.ficha.anexosTexto) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const anexLines = doc.splitTextToSize(data.ficha.anexosTexto, 170) as string[];
    anexLines.forEach((line, idx) => {
      doc.text(line, 20, qy + 5.5 + idx * 4.5);
    });
    qy += anexLines.length * 4.5 + 3;
  }

  if (data.anexosImagens.length === 0) {
    drawSignature(doc, 252, data.assinanteNome, data.assinanteCargo);
  }
  drawFooter(doc);

  // Página 3 opcional para fotos anexadas, mantendo Página 2 limpa e fiel ao modelo
  if (data.anexosImagens.length > 0) {
    doc.addPage();
    drawHeader(doc, headerImgDataUrl);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Anexos Fotográficos — C.I. Nº ${data.numeroCI}`, 20, 48);

    const slots = [
      { x: 20, y: 56 },
      { x: 108, y: 56 },
      { x: 20, y: 160 },
      { x: 108, y: 160 },
    ];

    data.anexosImagens.slice(0, 4).forEach((img, idx) => {
      const slot = slots[idx];
      doc.setDrawColor(200, 200, 200);
      doc.rect(slot.x, slot.y, 82, 92);
      try {
        const format = img.dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(img.dataUrl, format, slot.x + 2, slot.y + 2, 78, 78, undefined, 'FAST');
      } catch {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text('Imagem anexada', slot.x + 41, slot.y + 45, { align: 'center' });
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(img.name.slice(0, 38), slot.x + 41, slot.y + 87, { align: 'center' });
    });

    drawSignature(doc, 255, data.assinanteNome, data.assinanteCargo);
    drawFooter(doc);
  }

  const safeNum = (data.numeroCI || 'nova').replace(/[^\w-]+/g, '_');
  const safeUnit = (data.proprioPublico || 'unidade')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .slice(0, 32);

  const fileName = `CI_${safeNum}_${safeUnit}.pdf`;
  const pdfArrayBuffer = doc.output('arraybuffer');
  const base64 = arrayBufferToBase64(pdfArrayBuffer);

  if (options?.download !== false) {
    doc.save(fileName);
  }

  return { fileName, base64 };
}
