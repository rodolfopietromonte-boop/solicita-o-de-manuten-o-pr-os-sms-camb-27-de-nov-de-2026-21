import type { MaintenanceOrder, PublicOrderView } from '../types/maintenance';

/** Builds a WhatsApp share URL (wa.me) with a formatted OS summary and deep-link. */
export function buildWhatsAppShareUrl(
  order: Pick<
    MaintenanceOrder | PublicOrderView,
    'protocol' | 'unit' | 'sectorLocation' | 'priority' | 'status' | 'title'
  >
): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const link = origin
    ? `${origin}/?os=${encodeURIComponent(order.protocol)}`
    : '';
  const lines = [
    `*OS ${order.protocol}* — Manutenção SMS Cambé`,
    `Unidade: ${order.unit}`,
    `Local: ${order.sectorLocation}`,
    `Prioridade: ${order.priority} · Status: ${order.status}`,
    `Resumo: ${order.title}`,
  ];
  if (link) {
    lines.push(`Acompanhar: ${link}`);
  }
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
