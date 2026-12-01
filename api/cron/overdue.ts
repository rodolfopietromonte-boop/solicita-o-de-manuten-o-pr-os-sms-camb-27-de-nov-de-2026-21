import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const RECIPIENT = 'manutencaosaude@cambe.pr.gov.br';
const OVERDUE_MS = 7 * 24 * 60 * 60 * 1000;

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const br = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  const date = br
    ? new Date(`${br[3]}-${br[2]}-${br[1]}T${br[4] || '00'}:${br[5] || '00'}:00-03:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido.' });
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const resendKey = process.env.RESEND_API_KEY || '';
  const sender = process.env.EMAIL_FROM || '';
  if (!supabaseUrl || !serviceKey || !resendKey || !sender) {
    return res.status(503).json({ error: 'Configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY e EMAIL_FROM.' });
  }

  try {
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.from('maintenance_orders').select('payload');
    if (error) throw error;
    const now = Date.now();
    const overdue = (data || []).map((row) => row.payload as Record<string, unknown>).filter((order) => {
      if (order.status === 'Concluída' || order.status === 'Cancelada') return false;
      const opened = parseDate(order.createdAt);
      return Boolean(opened && now - opened.getTime() >= OVERDUE_MS);
    });

    if (!overdue.length) return res.status(200).json({ sent: false, overdue: 0 });
    const rows = overdue.map((order) => {
      const opened = parseDate(order.createdAt)!;
      const days = Math.floor((now - opened.getTime()) / (24 * 60 * 60 * 1000));
      return `<tr><td>${escapeHtml(order.protocol)}</td><td>${escapeHtml(order.unit)}</td><td>${escapeHtml(order.title || order.description)}</td><td>${escapeHtml(order.status)}</td><td>${days} dias</td><td>${escapeHtml(order.createdAt)}</td></tr>`;
    }).join('');
    const html = `<div style="font-family:Arial,sans-serif;color:#0f172a"><h2>Solicitações de manutenção há mais de 7 dias</h2><p>Há ${overdue.length} solicitação(ões) ainda não concluída(s) e aberta(s) há pelo menos 7 dias corridos.</p><table style="border-collapse:collapse;width:100%"><thead><tr>${['Protocolo','Unidade','Solicitação','Status','Tempo em aberto','Abertura'].map((heading) => `<th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:8px;text-align:left">${heading}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><p style="font-size:12px;color:#475569">Mensagem automática da Central de Manutenção.</p></div>`;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: sender, to: [RECIPIENT], subject: `Alerta: ${overdue.length} solicitação(ões) há mais de 7 dias`, html }),
    });
    if (!response.ok) {
      const details = await response.text();
      console.error('[overdue-cron] email provider rejected request', { status: response.status, details });
      return res.status(502).json({ error: 'Falha ao enviar o e-mail de alerta.' });
    }
    return res.status(200).json({ sent: true, overdue: overdue.length });
  } catch (error) {
    console.error('[overdue-cron] failed to process overdue requests', error);
    return res.status(500).json({ error: 'Falha ao processar alertas de solicitações vencidas.' });
  }
}
