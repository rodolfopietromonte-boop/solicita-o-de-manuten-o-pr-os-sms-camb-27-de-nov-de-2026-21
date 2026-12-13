import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, isValidProtocol, nextProtocol, slaTarget } from '../lib/domain.ts';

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
