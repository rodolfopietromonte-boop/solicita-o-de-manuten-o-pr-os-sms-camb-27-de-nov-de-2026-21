// Regras puras do portal de Solicitação de Manutenção (sem I/O), testáveis isoladamente.

export const PROTOCOL_PATTERN = /^OS-(\d{4})-(\d{4,})$/;

export function isValidProtocol(value: unknown): boolean {
  return typeof value === 'string' && PROTOCOL_PATTERN.test(value.trim());
}

/** SLA textual por prioridade, como exibido ao solicitante. */
export function slaTarget(priority: string): string {
  if (priority === 'Emergência') return 'Atendimento imediato (até 2h)';
  if (priority === 'Alta') return 'Até 24 horas';
  if (priority === 'Normal') return 'Até 48 horas';
  return 'Até 72 horas úteis';
}

/** Próximo protocolo OS-ANO-NNNN a partir dos protocolos existentes do ano. */
export function nextProtocol(existing: Iterable<unknown>, year: number): string {
  let max = 0;
  for (const item of existing) {
    const match = typeof item === 'string' ? item.match(PROTOCOL_PATTERN) : null;
    if (match && Number(match[1]) === year) max = Math.max(max, Number(match[2]));
  }
  return `OS-${year}-${String(max + 1).padStart(4, '0')}`;
}

/** Limpa texto de entrada: só string, sem espaços nas pontas, com teto de tamanho. */
export function cleanText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
