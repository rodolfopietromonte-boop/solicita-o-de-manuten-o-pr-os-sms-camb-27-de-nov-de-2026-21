import { useMemo, useState } from 'react';
import { BarChart3, FileSpreadsheet, FileText, FilterX, Search, TrendingUp } from 'lucide-react';
import cabecalhoCambe from '../assets/cabecalho-cambe.png';
import type { MaintenanceOrder, OrderStatus, PriorityLevel } from '../types/maintenance';

interface DashboardViewProps {
  orders: MaintenanceOrder[];
  isLoading: boolean;
  onOpenOrder: (protocol: string) => void;
}

type DateRangeKey = 'all' | 'today' | '7d' | 'month' | 'quarter' | 'custom';
type StatusFilter = OrderStatus;

const STATUS_OPTIONS: StatusFilter[] = ['Recebida', 'Em Triagem', 'Em Execução', 'Aguardando Peça', 'Concluída'];
const COLORS = ['#0f4c81', '#0d9488', '#f59e0b', '#7c3aed', '#ef4444', '#64748b'];

function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const br = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  const date = br
    ? new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]), Number(br[4] || 0), Number(br[5] || 0))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function completionDate(order: MaintenanceOrder): Date | null {
  const event = [...(order.timeline || [])].reverse().find((item) => item.status === 'Concluída');
  return parseDate(event?.at);
}

function getMaintenanceType(order: MaintenanceOrder): string {
  if (order.discipline === 'equipamento_medico') {
    const detail = `${order.equipmentCategory || ''} ${order.equipmentName || ''} ${order.serviceType || ''}`.toLowerCase();
    return /odont|odontol/.test(detail) ? 'Equipamento odontológico' : /refrigera|câmara|vacina/.test(detail) ? 'Refrigeração' : 'Equipamento médico';
  }
  const detail = `${order.buildingSpecialty || ''} ${order.title || ''} ${order.description || ''}`.toLowerCase();
  if (/refrigera|climatiza|ar-condicionado/.test(detail)) return 'Refrigeração';
  if (/rede lógica|internet|telefonia|ti\b/.test(detail)) return 'TI / Rede';
  if (/elétrica|ilumina/.test(detail)) return 'Elétrica';
  return 'Predial';
}

function getDurationHours(order: MaintenanceOrder): number | null {
  const opened = parseDate(order.createdAt);
  const closed = completionDate(order);
  return opened && closed ? Math.max(0, (closed.getTime() - opened.getTime()) / 3600000) : null;
}

function formatDuration(hours: number | null): string {
  if (hours === null) return '—';
  if (hours < 24) return `${Math.round(hours)} h`;
  return `${(hours / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`;
}

function dateInputValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char);
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  const safeText = /^[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function downloadCsv(orders: MaintenanceOrder[], period: string) {
  const sorted = [...orders].sort((a, b) => a.unit.localeCompare(b.unit, 'pt-BR') || a.protocol.localeCompare(b.protocol));
  const headers = ['Protocolo', 'Unidade de Saúde', 'Setor', 'Solicitante', 'Data de Abertura', 'Tipo', 'Descrição do Problema', 'Prioridade', 'Status', 'Data de Conclusão', 'Tempo de Atendimento'];
  const rows: unknown[][] = [];
  let currentUnit = '';
  let unitOrders: MaintenanceOrder[] = [];
  const appendUnitSummary = () => {
    if (!unitOrders.length) return;
    const completed = unitOrders.filter((order) => order.status === 'Concluída').length;
    rows.push(['SUBTOTAL', currentUnit, '', '', '', '', `Total: ${unitOrders.length}`, '', `Concluídos: ${completed} · Pendentes: ${unitOrders.length - completed}`, '', '']);
  };
  sorted.forEach((order) => {
    if (currentUnit && order.unit !== currentUnit) appendUnitSummary();
    if (order.unit !== currentUnit) { currentUnit = order.unit; unitOrders = []; }
    unitOrders.push(order);
    rows.push([
      order.protocol, order.unit, order.sectorLocation, order.requesterName, order.createdAt,
      getMaintenanceType(order), order.description, order.priority, order.status,
      order.status === 'Concluída' ? completionDate(order)?.toLocaleString('pt-BR') || '' : '',
      formatDuration(getDurationHours(order)),
    ]);
  });
  appendUnitSummary();
  const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `relatorio-manutencao-${period.replace(/[^\w-]/g, '-')}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function printReport(orders: MaintenanceOrder[], period: string, selectedUnit: string) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.alert('Não foi possível abrir a janela de impressão. Permita pop-ups neste navegador e tente novamente.');
    return;
  }
  printWindow.opener = null;
  const grouped = new Map<string, MaintenanceOrder[]>();
  [...orders].sort((a, b) => a.unit.localeCompare(b.unit, 'pt-BR')).forEach((order) => {
    const list = grouped.get(order.unit) || [];
    list.push(order);
    grouped.set(order.unit, list);
  });
  const sections = [...grouped.entries()].map(([unit, list]) => {
    const done = list.filter((order) => order.status === 'Concluída').length;
    const pending = list.length - done;
    return `<section><h2>${escapeHtml(unit)}</h2><p class="summary">Total: ${list.length} · Concluídos: ${done} · Pendentes: ${pending}</p><table><thead><tr><th>Protocolo</th><th>Abertura</th><th>Solicitante</th><th>Tipo</th><th>Descrição</th><th>Prioridade</th><th>Status</th><th>Conclusão</th><th>Tempo</th></tr></thead><tbody>${list.map((order) => `<tr><td>${escapeHtml(order.protocol)}</td><td>${escapeHtml(order.createdAt)}</td><td>${escapeHtml(order.requesterName)}</td><td>${escapeHtml(getMaintenanceType(order))}</td><td>${escapeHtml(order.description)}</td><td>${escapeHtml(order.priority)}</td><td>${escapeHtml(order.status)}</td><td>${escapeHtml(order.status === 'Concluída' ? completionDate(order)?.toLocaleString('pt-BR') || '—' : '—')}</td><td>${escapeHtml(formatDuration(getDurationHours(order)))}</td></tr>`).join('')}</tbody></table></section>`;
  }).join('');
  printWindow.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de Manutenção</title><style>body{font:12px Arial,sans-serif;color:#0f172a;margin:18mm}header{text-align:center;border-bottom:2px solid #166534;padding-bottom:10px;margin-bottom:16px}header img{max-width:420px;width:100%;height:auto}h1{font-size:18px;margin:10px 0 4px}h2{font-size:14px;color:#0f4c81;margin:16px 0 4px}.summary{margin:0 0 8px;color:#475569}table{border-collapse:collapse;width:100%;font-size:9px;margin-bottom:12px}th,td{border:1px solid #cbd5e1;padding:5px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f1f5f9}section{break-inside:avoid}footer{margin-top:24px;display:flex;justify-content:space-around;text-align:center}footer span{border-top:1px solid #475569;padding:6px 24px}@page{size:A4 landscape;margin:12mm}@media print{body{margin:0}}</style></head><body><header><img src="${escapeHtml(cabecalhoCambe)}"><h1>Relatório de Solicitações de Manutenção</h1><div>Período analisado: ${escapeHtml(period)} · Unidade: ${escapeHtml(selectedUnit === 'all' ? 'Todas' : selectedUnit)}</div><div>Emitido em ${new Date().toLocaleString('pt-BR')}</div></header><div class="summary">Total de solicitações: ${orders.length} · Concluídos: ${orders.filter((order) => order.status === 'Concluída').length} · Pendentes: ${orders.filter((order) => order.status !== 'Concluída').length}</div>${sections || '<p>Nenhuma solicitação para os filtros selecionados.</p>'}<footer><span>Responsável pelo relatório</span><span>Gestor / Secretaria</span></footer><script>window.onload=()=>window.print()</script></body></html>`);
  printWindow.document.close();
}

function Card({ title, value, caption, color = 'blue' }: { title: string; value: string | number; caption: string; color?: string }) {
  const colorClasses: Record<string, string> = { blue: 'text-[#0F4C81] bg-blue-50', amber: 'text-amber-700 bg-amber-50', green: 'text-emerald-700 bg-emerald-50', red: 'text-red-700 bg-red-50' };
  return <article className="bg-white border border-slate-200 rounded-lg p-4"><div className="text-xs font-medium text-slate-500">{title}</div><div className={`mt-2 inline-flex rounded-md px-2.5 py-1 text-2xl font-bold ${colorClasses[color]}`}>{value}</div><div className="mt-2 text-[11px] text-slate-500">{caption}</div></article>;
}

export function DashboardView({ orders, isLoading, onOpenOrder }: DashboardViewProps) {
  const [range, setRange] = useState<DateRangeKey>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [unit, setUnit] = useState('all');
  const [type, setType] = useState('all');
  const [statuses, setStatuses] = useState<StatusFilter[]>([]);
  const [priority, setPriority] = useState('all');
  const [page, setPage] = useState(1);
  const [showStatusOptions, setShowStatusOptions] = useState(false);
  const pageSize = 10;

  const units = useMemo(() => [...new Set(orders.map((order) => order.unit).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [orders]);
  const types = useMemo(() => [...new Set(orders.map(getMaintenanceType))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [orders]);
  const periodLabel = range === 'today' ? 'Hoje' : range === '7d' ? 'Últimos 7 dias' : range === 'month' ? 'Este mês' : range === 'quarter' ? 'Último trimestre' : range === 'all' ? 'Todo o período' : `${dateFrom || 'Início'} a ${dateTo || 'Hoje'}`;

  const filtered = useMemo(() => {
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999`) : null;
    return orders.filter((order) => {
      const opened = parseDate(order.createdAt);
      if (from && (!opened || opened < from)) return false;
      if (to && (!opened || opened > to)) return false;
      if (unit !== 'all' && order.unit !== unit) return false;
      if (type !== 'all' && getMaintenanceType(order) !== type) return false;
      if (statuses.length && !statuses.includes(order.status as StatusFilter)) return false;
      if (priority !== 'all' && order.priority !== priority) return false;
      return true;
    }).sort((a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0));
  }, [orders, dateFrom, dateTo, unit, type, statuses, priority]);

  const total = filtered.length;
  const completed = filtered.filter((order) => order.status === 'Concluída').length;
  const pending = filtered.filter((order) => order.status !== 'Concluída' && String(order.status) !== 'Cancelada').length;
  const urgentOpen = filtered.filter((order) => order.status !== 'Concluída' && String(order.status) !== 'Cancelada' && (order.priority === 'Alta' || order.priority === 'Emergência')).length;
  const durations = filtered.map(getDurationHours).filter((value): value is number => value !== null);
  const averageHours = durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null;
  const resolutionRate = total ? Math.round((completed / total) * 100) : 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const pageOrders = filtered.slice((page - 1) * pageSize, page * pageSize);

  const applyRange = (next: DateRangeKey) => {
    setRange(next);
    setPage(1);
    if (next === 'custom') return;
    if (next === 'all') { setDateFrom(''); setDateTo(''); return; }
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (next === '7d') start.setDate(start.getDate() - 6);
    if (next === 'month') start.setDate(1);
    if (next === 'quarter') start.setMonth(start.getMonth() - 3);
    setDateFrom(dateInputValue(start));
    setDateTo(dateInputValue(end));
  };

  const clearFilters = () => {
    setRange('all'); setDateFrom(''); setDateTo(''); setUnit('all'); setType('all'); setStatuses([]); setPriority('all'); setPage(1);
  };

  const toggleStatus = (status: StatusFilter) => {
    setStatuses((current) => current.includes(status) ? current.filter((item) => item !== status) : [...current, status]);
    setPage(1);
  };

  const unitCounts = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach((order) => counts.set(order.unit, (counts.get(order.unit) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [filtered]);
  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach((order) => counts.set(getMaintenanceType(order), (counts.get(getMaintenanceType(order)) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);
  const statusCounts = STATUS_OPTIONS.map((status) => ({ status, count: filtered.filter((order) => order.status === status).length }));

  const timeline = useMemo(() => {
    if (!filtered.length) return [];
    const dates = filtered.map((order) => parseDate(order.createdAt)).filter((date): date is Date => Boolean(date));
    if (!dates.length) return [];
    const earliest = new Date(Math.min(...dates.map((date) => date.getTime())));
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())));
    const monthly = latest.getTime() - earliest.getTime() > 100 * 86400000;
    const groups = new Map<string, { label: string; opened: number; completed: number; sort: number }>();
    filtered.forEach((order) => {
      const opened = parseDate(order.createdAt);
      if (!opened) return;
      const key = monthly ? `${opened.getFullYear()}-${opened.getMonth()}` : dateInputValue(opened);
      const label = monthly ? opened.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }) : opened.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const group = groups.get(key) || { label, opened: 0, completed: 0, sort: monthly ? new Date(opened.getFullYear(), opened.getMonth(), 1).getTime() : new Date(opened.getFullYear(), opened.getMonth(), opened.getDate()).getTime() };
      group.opened++;
      if (completionDate(order)) group.completed++;
      groups.set(key, group);
    });
    return [...groups.values()].sort((a, b) => a.sort - b.sort).slice(-12);
  }, [filtered]);

  const maxTimeline = Math.max(1, ...timeline.flatMap((item) => [item.opened, item.completed]));
  const maxUnit = Math.max(1, ...unitCounts.map(([, count]) => count));
  const donutTotal = typeCounts.reduce((sum, [, count]) => sum + count, 0) || 1;
  let donutCursor = 0;
  const donutStops = typeCounts.map(([, count], index) => {
    const start = donutCursor;
    donutCursor += (count / donutTotal) * 100;
    return `${COLORS[index % COLORS.length]} ${start}% ${donutCursor}%`;
  }).join(', ');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div><p className="text-xs font-semibold text-[#0F4C81] uppercase tracking-wide">Área administrativa</p><h1 className="text-xl font-bold text-slate-900">Dashboard / Métricas</h1><p className="text-sm text-slate-600 mt-1">Indicadores de desempenho das solicitações de manutenção.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadCsv(filtered, periodLabel)} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><FileSpreadsheet className="h-4 w-4"/>Exportar CSV</button>
          <button type="button" onClick={() => printReport(filtered, periodLabel, unit)} className="inline-flex items-center gap-2 rounded-md bg-[#0F4C81] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c3c66]"><FileText className="h-4 w-4"/>Relatório / PDF</button>
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Search className="h-4 w-4 text-[#0F4C81]"/>Filtros do relatório</h2><button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F4C81]"><FilterX className="h-3.5 w-3.5"/>Limpar filtros</button></div>
        <div className="flex flex-wrap gap-2">{([['today','Hoje'],['7d','Últimos 7 dias'],['month','Este mês'],['quarter','Último trimestre'],['all','Todo o período']] as [DateRangeKey,string][]).map(([key,label])=><button key={key} type="button" onClick={()=>applyRange(key)} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${range===key?'border-[#0F4C81] bg-blue-50 text-[#0F4C81]':'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
          <label className="text-[11px] font-semibold text-slate-600">Data inicial<input type="date" value={dateFrom} onChange={(e)=>{setRange('custom');setDateFrom(e.target.value);setPage(1)}} className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs text-slate-800"/></label>
          <label className="text-[11px] font-semibold text-slate-600">Data final<input type="date" value={dateTo} onChange={(e)=>{setRange('custom');setDateTo(e.target.value);setPage(1)}} className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs text-slate-800"/></label>
          <label className="text-[11px] font-semibold text-slate-600">Unidade / Setor<input list="dashboard-units" value={unit === 'all' ? '' : unit} placeholder="Todas as unidades" onChange={(e)=>{setUnit(e.target.value || 'all');setPage(1)}} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"/><datalist id="dashboard-units">{units.map((item)=><option key={item} value={item}/>)}</datalist></label>
          <label className="text-[11px] font-semibold text-slate-600">Tipo de manutenção<select value={type} onChange={(e)=>{setType(e.target.value);setPage(1)}} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="all">Todos os tipos</option>{types.map((item)=><option key={item}>{item}</option>)}</select></label>
          <div className="relative text-[11px] font-semibold text-slate-600">Status do chamado<button type="button" aria-expanded={showStatusOptions} onClick={()=>setShowStatusOptions((value)=>!value)} className="mt-1 flex w-full items-center justify-between rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal text-slate-700">{statuses.length?`${statuses.length} selecionado(s)`:'Todos os status'}<span>⌄</span></button>{showStatusOptions&&<div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-slate-200 bg-white p-2 shadow-lg">{STATUS_OPTIONS.map((item)=><label key={item} className="flex items-center gap-2 px-1 py-1.5 text-xs font-normal"><input type="checkbox" checked={statuses.includes(item)} onChange={()=>toggleStatus(item)}/>{item}</label>)}</div>}</div>
          <label className="text-[11px] font-semibold text-slate-600">Prioridade<select value={priority} onChange={(e)=>{setPriority(e.target.value);setPage(1)}} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="all">Todas</option>{(['Baixa','Normal','Alta','Emergência'] as PriorityLevel[]).map((item)=><option key={item}>{item}</option>)}</select></label>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {isLoading ? Array.from({length:4},(_,index)=><div key={index} className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white p-4"><div className="h-3 w-28 rounded bg-slate-200"/><div className="mt-4 h-8 w-20 rounded bg-slate-100"/></div>) : <><Card title="Total de solicitações" value={total} caption={periodLabel}/><Card title="Abertos / pendentes" value={pending} caption={`${urgentOpen} com prioridade alta ou emergencial`} color={urgentOpen?'red':'amber'}/><Card title="Concluídos" value={`${completed} · ${resolutionRate}%`} caption="Percentual resolvido no filtro atual" color="green"/><Card title="Tempo médio de atendimento" value={formatDuration(averageHours)} caption={`${durations.length} solicitações concluídas com duração válida`}/></>}
      </section>

      {total ? <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <article className="rounded-lg border border-slate-200 bg-white p-4"><div className="mb-3 flex items-center gap-2"><TrendingUp className="h-4 w-4 text-[#0F4C81]"/><h2 className="text-sm font-bold">Evolução temporal</h2></div><div className="flex flex-wrap gap-4 text-[11px] text-slate-600"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0F4C81]"/>Solicitações abertas</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0D9488]"/>Concluídas</span></div><div className="mt-3 flex h-44 items-end gap-2 overflow-x-auto border-b border-l border-slate-200 px-2 pt-4">{timeline.map((item,index)=><div key={item.label+index} className="flex h-full min-w-8 flex-1 items-end justify-center gap-1" title={`${item.label}: ${item.opened} abertas / ${item.completed} concluídas`}><div className="w-2.5 rounded-t bg-[#0F4C81]" style={{height:`${Math.max(3,item.opened/maxTimeline*100)}%`}}/><div className="w-2.5 rounded-t bg-[#0D9488]" style={{height:`${Math.max(3,item.completed/maxTimeline*100)}%`}}/></div>)}</div><div className="mt-1 flex justify-between text-[9px] text-slate-500">{timeline.filter((_,index)=>index===0||index===timeline.length-1||index%Math.ceil(timeline.length/5)===0).map((item,index)=><span key={index}>{item.label}</span>)}</div></article>
        <article className="rounded-lg border border-slate-200 bg-white p-4"><div className="mb-4 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-[#0F4C81]"/><h2 className="text-sm font-bold">Demandas por unidade</h2></div><div className="space-y-2.5">{unitCounts.map(([name,count])=><button key={name} type="button" onClick={()=>{setUnit(name);setPage(1)}} className="group grid w-full grid-cols-[minmax(90px,1fr)_3fr_32px] items-center gap-2 text-left text-[11px]"><span className="truncate text-slate-600 group-hover:text-[#0F4C81]">{name}</span><span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#0F4C81]" style={{width:`${count/maxUnit*100}%`}}/></span><span className="text-right font-semibold text-slate-700">{count}</span></button>)}</div></article>
        <article className="rounded-lg border border-slate-200 bg-white p-4"><h2 className="text-sm font-bold">Distribuição por tipo</h2><div className="mt-4 flex flex-col sm:flex-row items-center gap-5"><div className="relative h-36 w-36 shrink-0 rounded-full" style={{background:`conic-gradient(${donutStops})`}}><div className="absolute inset-7 flex items-center justify-center rounded-full bg-white text-center"><div><div className="text-xl font-bold text-slate-900">{total}</div><div className="text-[9px] text-slate-500">solicitações</div></div></div></div><div className="space-y-2">{typeCounts.map(([name,count],index)=><div key={name} className="flex items-center gap-2 text-xs"><span className="h-2.5 w-2.5 rounded-sm" style={{background:COLORS[index%COLORS.length]}}/><span className="text-slate-600">{name}</span><b className="text-slate-900">{count}</b></div>)}</div></div></article>
        <article className="rounded-lg border border-slate-200 bg-white p-4"><h2 className="text-sm font-bold">Funil por status</h2><div className="mt-4 flex h-8 overflow-hidden rounded-md">{statusCounts.filter((item)=>item.count).map((item,index)=><div key={item.status} title={`${item.status}: ${item.count}`} style={{width:`${item.count/total*100}%`,background:COLORS[index%COLORS.length]}} className="flex min-w-[3px] items-center justify-center overflow-hidden text-[9px] font-bold text-white">{item.count/total>0.1?item.count:''}</div>)}</div><div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2">{statusCounts.filter((item)=>item.count).map((item,index)=><div key={item.status} className="flex items-center gap-1.5 text-[11px]"><span className="h-2 w-2 rounded-sm" style={{background:COLORS[index%COLORS.length]}}/><span className="text-slate-600">{item.status}</span><b>{item.count}</b></div>)}</div></article>
      </section> : <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center"><div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"><BarChart3 className="h-5 w-5 text-slate-500"/></div><h2 className="text-sm font-bold text-slate-800">Nenhuma solicitação encontrada</h2><p className="mt-1 text-xs text-slate-500">Ajuste ou limpe os filtros para visualizar os indicadores.</p></div>}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-bold">Solicitações filtradas</h2><p className="text-[11px] text-slate-500">Clique em uma linha para abrir a consulta do chamado.</p></div><span className="text-xs text-slate-500">{total} registro(s)</span></div>
        {isLoading ? <div className="space-y-2 p-4">{Array.from({length:5},(_,i)=><div key={i} className="h-9 animate-pulse rounded bg-slate-100"/>)}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>{['Protocolo','Data','Unidade','Descrição','Tipo','Status','Tempo decorrido'].map((heading)=><th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{pageOrders.map((order)=><tr key={order.protocol} tabIndex={0} role="button" onClick={()=>onOpenOrder(order.protocol)} onKeyDown={(event)=>{if(event.key==='Enter')onOpenOrder(order.protocol)}} className="cursor-pointer hover:bg-blue-50/60"><td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-[#0F4C81]">{order.protocol}</td><td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{order.createdAt}</td><td className="px-3 py-2.5 text-slate-700">{order.unit}</td><td className="max-w-[220px] truncate px-3 py-2.5 text-slate-700" title={order.description}>{order.title || order.description}</td><td className="px-3 py-2.5 text-slate-600">{getMaintenanceType(order)}</td><td className="px-3 py-2.5"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold">{order.status}</span></td><td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{order.status==='Concluída'?formatDuration(getDurationHours(order)):formatDuration((Date.now()-(parseDate(order.createdAt)?.getTime()||Date.now()))/3600000)}</td></tr>)}</tbody></table>{!pageOrders.length&&<div className="p-8 text-center text-xs text-slate-500">Nenhum chamado para exibir.</div>}</div>}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3"><span className="text-[11px] text-slate-500">Página {page} de {pageCount}</span><div className="flex gap-2"><button type="button" disabled={page<=1} onClick={()=>setPage((value)=>Math.max(1,value-1))} className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-40">Anterior</button><button type="button" disabled={page>=pageCount} onClick={()=>setPage((value)=>Math.min(pageCount,value+1))} className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-40">Próxima</button></div></div>
      </section>
    </div>
  );
}
