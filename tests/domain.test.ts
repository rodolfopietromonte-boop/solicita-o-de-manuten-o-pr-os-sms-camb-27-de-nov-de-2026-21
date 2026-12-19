import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanText,
  createRateLimiter,
  getSlaStatus,
  isLogicallyDeleted,
  isValidProtocol,
  nextProtocol,
  publicOrderView,
  sanitizeOrderPhotos,
  slaHoursForPriority,
  slaTarget,
  validatePdfUpload,
} from '../lib/domain.ts';

test('protocolo válido OS-ANO-NNNN', () => {
  assert.equal(isValidProtocol('OS-2026-0001'), true);
  assert.equal(isValidProtocol('OS-2026-12345'), true);
  assert.equal(isValidProtocol('CI-2026-0001'), false);
  assert.equal(isValidProtocol('OS-26-1'), false);
  assert.equal(isValidProtocol(''), false);
  assert.equal(isValidProtocol(null), false);
});

test('próximo protocolo sequencial por ano', () => {
  assert.equal(nextProtocol([], 2026), 'OS-2026-0001');
  assert.equal(nextProtocol(['OS-2026-0001', 'OS-2026-0009', 'OS-2025-9999'], 2026), 'OS-2026-0010');
  assert.equal(nextProtocol(['lixo', null, 42, 'CI-HIST-1'], 2026), 'OS-2026-0001');
});

test('SLA por prioridade', () => {
  assert.match(slaTarget('Emergência'), /2h/);
  assert.match(slaTarget('Alta'), /24/);
  assert.match(slaTarget('Normal'), /48/);
  assert.match(slaTarget('Baixa'), /72/);
  assert.match(slaTarget('desconhecida'), /72/);
});

test('cleanText valida tipo, apara e limita', () => {
  assert.equal(cleanText('  abc  '), 'abc');
  assert.equal(cleanText(123), '');
  assert.equal(cleanText(null), '');
  assert.equal(cleanText('abcdef', 3), 'abc');
});


const fullOrder = {
  protocol: 'OS-2026-0007',
  title: 'Vazamento no banheiro',
  unit: 'UBS Exemplo',
  sectorLocation: 'Banheiro',
  discipline: 'predial',
  buildingSpecialty: 'Hidráulica',
  equipmentName: undefined,
  priority: 'Alta',
  status: 'Em Execução',
  assignedTechnician: 'Equipe Técnica',
  createdAt: '01/12/2026 08:00',
  updatedAt: '02/12/2026 09:00',
  slaTarget: 'Até 24 horas',
  requesterName: 'Nome Sensível',
  requesterContact: 'ramal 123',
  localSupervisor: 'Supervisora Sensível',
  serialNumber: 'SERIE123',
  assetTag: 'PAT-999',
  description: 'Descrição detalhada sensível',
  accessNotes: 'Chave na portaria',
  manufacturer: 'Fabricante X',
  model: 'Modelo Y',
  timeline: [
    {
      id: 'evt-1',
      at: '01/12/2026 08:00',
      status: 'Recebida',
      actor: 'Nome Sensível',
      note: 'Solicitação aberta.',
    },
    {
      id: 'evt-2',
      at: '02/12/2026 09:00',
      status: 'Em Execução',
      actor: 'Técnico (tecnico@exemplo.pr.gov.br)',
      note: 'Equipe no local.',
    },
  ],
};

test('publicOrderView expõe só os campos públicos mínimos', () => {
  const view = publicOrderView(fullOrder);
  assert.equal(view.protocol, 'OS-2026-0007');
  assert.equal(view.title, 'Vazamento no banheiro');
  assert.equal(view.buildingSpecialty, 'Hidráulica');
  assert.equal(view.assignedTechnician, 'Equipe Técnica');
  assert.equal(view.timeline.length, 2);
  assert.equal(view.timeline[1].actor, 'Técnico');

  const serialized = JSON.stringify(view);
  for (const sensitive of [
    'requesterName',
    'requesterContact',
    'localSupervisor',
    'serialNumber',
    'assetTag',
    'description',
    'accessNotes',
    'manufacturer',
    'model',
    'Nome Sensível',
    'ramal 123',
    'Supervisora Sensível',
    'SERIE123',
    'PAT-999',
    'Descrição detalhada sensível',
    'Chave na portaria',
    'Fabricante X',
    'Modelo Y',
    'tecnico@exemplo.pr.gov.br',
  ]) {
    assert.ok(!serialized.includes(sensitive), `não deve vazar: ${sensitive}`);
  }
  assert.deepEqual(Object.keys(view).sort(), [
    'assignedTechnician',
    'buildingSpecialty',
    'createdAt',
    'discipline',
    'priority',
    'protocol',
    'sectorLocation',
    'slaTarget',
    'status',
    'timeline',
    'title',
    'unit',
    'updatedAt',
  ]);
});

test('publicOrderView inclui equipmentName e omite especialidade ausente', () => {
  const view = publicOrderView({
    ...fullOrder,
    discipline: 'equipamento_medico',
    buildingSpecialty: undefined,
    equipmentName: 'Monitor multiparamétrico',
    timeline: undefined,
  });
  assert.equal(view.equipmentName, 'Monitor multiparamétrico');
  assert.ok(!('buildingSpecialty' in view));
  assert.deepEqual(view.timeline, []);
});

test('isLogicallyDeleted detecta deletedAt', () => {
  assert.equal(isLogicallyDeleted({ deletedAt: '2026-12-13T00:00:00.000Z' }), true);
  assert.equal(isLogicallyDeleted({}), false);
  assert.equal(isLogicallyDeleted({ deletedAt: '' }), false);
  assert.equal(isLogicallyDeleted(null), false);
  assert.equal(isLogicallyDeleted('texto'), false);
});

function pdfBase64(bytes: number): string {
  const header = Buffer.from('%PDF-1.4\n', 'utf8');
  const body = Buffer.alloc(Math.max(0, bytes - header.length), 0x20);
  return Buffer.concat([header, body]).toString('base64');
}

test('validatePdfUpload aceita PDF válido (com ou sem data URI)', () => {
  assert.deepEqual(validatePdfUpload({ fileName: 'OS-2026-0007.pdf', pdfBase64: pdfBase64(1024) }), { ok: true });
  assert.deepEqual(
    validatePdfUpload({
      fileName: 'CI_1_2026.PDF',
      pdfBase64: `data:application/pdf;base64,${pdfBase64(512)}`,
    }),
    { ok: true }
  );
});

test('validatePdfUpload rejeita nome inválido, path e extensão errada', () => {
  const valid = pdfBase64(512);
  assert.equal(validatePdfUpload({ fileName: '', pdfBase64: valid }).ok, false);
  assert.equal(validatePdfUpload({ fileName: '../OS-2026-0007.pdf', pdfBase64: valid }).ok, false);
  assert.equal(validatePdfUpload({ fileName: 'pasta\\OS-2026-0007.pdf', pdfBase64: valid }).ok, false);
  assert.equal(validatePdfUpload({ fileName: 'OS-2026-0007.txt', pdfBase64: valid }).ok, false);
  assert.equal(validatePdfUpload({ fileName: '.pdf', pdfBase64: valid }).ok, false);
});

test('validatePdfUpload rejeita base64 inválido e conteúdo que não é PDF', () => {
  assert.equal(validatePdfUpload({ fileName: 'a.pdf', pdfBase64: '' }).ok, false);
  assert.equal(validatePdfUpload({ fileName: 'a.pdf', pdfBase64: '!!!não-base64!!!' }).ok, false);
  const notPdf = Buffer.from('isto não é um pdf', 'utf8').toString('base64');
  const result = validatePdfUpload({ fileName: 'a.pdf', pdfBase64: notPdf });
  assert.equal(result.ok, false);
  assert.match(result.ok === false ? result.error : '', /não é um PDF válido/);
});

test('validatePdfUpload impõe teto de 3 MB decodificado', () => {
  const limit = 3 * 1024 * 1024;
  assert.equal(validatePdfUpload({ fileName: 'a.pdf', pdfBase64: pdfBase64(limit) }).ok, true);
  const over = validatePdfUpload({ fileName: 'a.pdf', pdfBase64: pdfBase64(limit + 1) });
  assert.equal(over.ok, false);
  assert.match(over.ok === false ? over.error : '', /3 MB/);
});

test('createRateLimiter limita por chave na janela deslizante', () => {
  const limiter = createRateLimiter({ limit: 3, windowMs: 1000 });
  assert.equal(limiter.check('ip-a', 0), true);
  assert.equal(limiter.check('ip-a', 100), true);
  assert.equal(limiter.check('ip-a', 200), true);
  assert.equal(limiter.check('ip-a', 300), false);
  // Outra chave não é afetada.
  assert.equal(limiter.check('ip-b', 300), true);
  // Após a janela deslizar, volta a aceitar.
  assert.equal(limiter.check('ip-a', 1001), true);
  assert.equal(limiter.check('ip-a', 1101), true);
  assert.equal(limiter.check('ip-a', 1201), true);
  assert.equal(limiter.check('ip-a', 1250), false);
});

test('slaHoursForPriority e getSlaStatus calculam vencimento corretamente', () => {
  assert.equal(slaHoursForPriority('Emergência'), 2);
  assert.equal(slaHoursForPriority('Alta'), 24);
  assert.equal(slaHoursForPriority('Normal'), 48);
  assert.equal(slaHoursForPriority('Baixa'), 72);

  const opened = new Date(2026, 11, 19, 10, 0).getTime();
  assert.equal(getSlaStatus('19/12/2026 10:00', 'Emergência', 'Concluída', opened + 5 * 3600_000).state, 'completed');
  assert.equal(getSlaStatus('19/12/2026 10:00', 'Emergência', 'Recebida', opened + 30 * 60_000).state, 'ok');
  assert.equal(getSlaStatus('19/12/2026 10:00', 'Emergência', 'Recebida', opened + 90 * 60_000).state, 'warning');
  assert.equal(getSlaStatus('19/12/2026 10:00', 'Emergência', 'Recebida', opened + 4 * 3600_000).state, 'overdue');
});

test('sanitizeOrderPhotos aceita até 3 imagens válidas e rejeita inválidas', () => {
  const valid = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const input = [
    { id: '1', name: 'a.jpg', dataUrl: valid },
    { id: '2', name: 'bad.svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
    { id: '3', name: 'b.jpg', dataUrl: valid },
    { id: '4', name: 'c.jpg', dataUrl: valid },
    { id: '5', name: 'extra.jpg', dataUrl: valid },
  ];
  const out = sanitizeOrderPhotos(input);
  assert.equal(out?.length, 3);
  assert.equal(out?.[0].name, 'a.jpg');
  assert.equal(sanitizeOrderPhotos([]), undefined);
});
