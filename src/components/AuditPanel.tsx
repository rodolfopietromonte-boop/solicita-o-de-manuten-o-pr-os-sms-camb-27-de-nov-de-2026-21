import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import type { MaintenanceOrder } from '../types/maintenance';
import type { SavedCIHistoryItem } from '../types/ci';

interface AuditLogEntry {
  id: string;
  created_at: string;
  action: string;
  actor: string;
  entity: string;
  entity_id: string;
  detail?: Record<string, unknown>;
}

interface AuditPanelProps {
  getIdToken: () => Promise<string | null>;
  onOrderRestored?: (order: MaintenanceOrder) => void;
}

const ACTION_LABELS: Record<string, string> = {
  order_created: 'OS criada',
  order_progress: 'Andamento atualizado',
  order_deleted: 'OS excluída',
  order_restored: 'OS restaurada',
  ci_saved: 'C.I. salva',
  ci_deleted: 'C.I. excluída',
  ci_restored: 'C.I. restaurada',
  staff_added: 'Técnico adicionado',
  staff_removed: 'Técnico removido',
  pdf_uploaded: 'PDF enviado ao Drive',
};

function formatDateTime(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString('pt-BR');
}

export function AuditPanel({ getIdToken, onOrderRestored }: AuditPanelProps) {
  const [subTab, setSubTab] = useState<'logs' | 'deleted'>('logs');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [deletedOrders, setDeletedOrders] = useState<MaintenanceOrder[]>([]);
  const [deletedCis, setDeletedCis] = useState<SavedCIHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };
      const [auditRes, delRes] = await Promise.all([
        fetch('/api/admin/audit', { headers }),
        fetch('/api/admin/deleted', { headers }),
      ]);
      if (auditRes.ok) {
        const auditJson = await auditRes.json();
        setLogs(Array.isArray(auditJson.logs) ? auditJson.logs : []);
        setTableMissing(Boolean(auditJson.tableMissing));
      }
      if (delRes.ok) {
        const delJson = await delRes.json();
        setDeletedOrders(Array.isArray(delJson.orders) ? delJson.orders : []);
        setDeletedCis(Array.isArray(delJson.cis) ? delJson.cis : []);
      }
    } catch {
      setError('Falha ao carregar auditoria e registros excluídos.');
    } finally {
      setIsLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRestoreOrder = async (protocol: string) => {
    if (!window.confirm(`Restaurar a Ordem de Serviço ${protocol}?`)) return;
    setBusyId(protocol);
    setMessage(null);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(protocol)}/restore`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao restaurar OS.');
      setDeletedOrders((prev) => prev.filter((o) => o.protocol !== protocol));
      if (json.order) onOrderRestored?.(json.order as MaintenanceOrder);
      setMessage(`OS ${protocol} restaurada com sucesso.`);
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao restaurar OS.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreCi = async (item: SavedCIHistoryItem) => {
    const label = item.data?.numeroCI || item.id;
    if (!window.confirm(`Restaurar a C.I. ${label}?`)) return;
    setBusyId(item.id);
    setMessage(null);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(
        `/api/admin/cis/${encodeURIComponent(item.id)}/restore`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao restaurar C.I.');
      setDeletedCis((prev) => prev.filter((c) => c.id !== item.id));
      setMessage(`C.I. ${label} restaurada com sucesso.`);
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao restaurar C.I.');
    } finally {
      setBusyId(null);
    }
  };

  const totalDeleted = deletedOrders.length + deletedCis.length;

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-start gap-2.5">
          <History className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Auditoria & Registros Excluídos (Usuário Master)
            </h2>
            <p className="text-xs text-slate-600">
              Histórico de ações do sistema e restauração de OS / C.I.s excluídas logicamente.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            subTab === 'logs'
              ? 'bg-[#0F4C81] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Log de Auditoria ({logs.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('deleted')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            subTab === 'deleted'
              ? 'bg-[#0F4C81] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Excluídos ({totalDeleted})
        </button>
      </div>

      {message ? (
        <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
          {message}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {error}
        </div>
      ) : null}

      {subTab === 'logs' ? (
        tableMissing ? (
          <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-3">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              A tabela <code>maintenance_audit</code> ainda não foi criada no Supabase. Execute a migration SQL em <code>supabase/migrations/20261213_fase2_schema_e_auditoria.sql</code> para ativar o histórico de auditoria.
            </span>
          </div>
        ) : logs.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            {isLoading ? 'Carregando registros...' : 'Nenhum evento de auditoria registrado ainda.'}
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">Data / Hora</th>
                  <th className="py-2 px-3 font-semibold">Ação</th>
                  <th className="py-2 px-3 font-semibold">Ator</th>
                  <th className="py-2 px-3 font-semibold">Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono-tabular whitespace-nowrap text-slate-500">
                      {formatDateTime(entry.created_at)}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {ACTION_LABELS[entry.action] || entry.action}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{entry.actor}</td>
                    <td className="py-2 px-3 font-mono-tabular text-[#0F4C81] whitespace-nowrap">
                      {entry.entity_id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : totalDeleted === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          {isLoading ? 'Carregando excluídos...' : 'Nenhum registro excluído logicamente.'}
        </p>
      ) : (
        <div className="space-y-3">
          {deletedOrders.map((order) => (
            <div
              key={order.protocol}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-md border border-slate-200 bg-slate-50 text-xs"
            >
              <div className="min-w-0">
                <div className="font-mono-tabular font-bold text-slate-900">
                  {order.protocol} · {order.unit}
                </div>
                <div className="text-slate-600 mt-0.5">
                  {order.title} — Motivo: <strong>{order.deletionReason || 'Não informado'}</strong>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Excluída por {order.deletedBy || '—'} em {formatDateTime(order.deletedAt)}
                </div>
              </div>
              <button
                type="button"
                disabled={busyId === order.protocol}
                onClick={() => void handleRestoreOrder(order.protocol)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-[#0F4C81] hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar OS</span>
              </button>
            </div>
          ))}

          {deletedCis.map((ci) => {
            const label = ci.data?.numeroCI || ci.id;
            const deletedMeta = ci as SavedCIHistoryItem & {
              deletedAt?: string;
              deletedBy?: string;
              deletionReason?: string;
            };
            return (
              <div
                key={ci.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-md border border-slate-200 bg-slate-50 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono-tabular font-bold text-slate-900">
                    C.I. {label} · {ci.data?.proprioPublico || '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Excluída por {deletedMeta.deletedBy || '—'} em {formatDateTime(deletedMeta.deletedAt)}
                    {deletedMeta.deletionReason ? ` · Motivo: ${deletedMeta.deletionReason}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === ci.id}
                  onClick={() => void handleRestoreCi(ci)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-[#146C2E] hover:bg-emerald-50 disabled:opacity-60 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar C.I.</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
