import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { getSlaStatus, slaHoursForPriority } from '../../lib/domain';
import { useAuth } from '../contexts/AuthContext';
import { ORDER_STATUS_STEPS, PRIORITY_MATRIX } from '../data/catalog';
import { buildWhatsAppShareUrl } from '../utils/share';
import { AuditPanel } from './AuditPanel';
import type {
  Discipline,
  MaintenanceOrder,
  OrderStatus,
  PriorityLevel,
} from '../types/maintenance';

interface StaffEntry {
  email: string;
  name: string;
  role: 'master' | 'technician';
  active: boolean;
  addedAt: string;
}

interface StatusUpdateViewProps {
  orders: MaintenanceOrder[];
  isLoading: boolean;
  initialProtocol?: string | null;
  onRefresh: () => void;
  onOpenPrint: (order: MaintenanceOrder) => void;
  onGenerateCI?: (order: MaintenanceOrder) => void;
  onOrderUpdated: (updated: MaintenanceOrder) => void;
  onOrderDeleted?: (protocol: string) => void;
}

const STATUS_TEXT_STYLE: Record<OrderStatus, string> = {
  Recebida: 'text-slate-700',
  'Em Triagem': 'text-amber-700',
  'Em Execução': 'text-sky-700',
  'Aguardando Peça': 'text-amber-800',
  Concluída: 'text-emerald-700',
};

const QUICK_TECH_NOTES = [
  'Chamado recebido e encaminhado para triagem técnica.',
  'Equipe técnica em atendimento no local.',
  'Aguardando aquisição / fornecimento de peça de reposição.',
  'Serviço executado e testado em conjunto com a unidade.',
];

function parseOrderDate(value?: string | null): Date | null {
  if (!value || typeof value !== 'string') return null;
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  const date = match
    ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] || 0), Number(match[5] || 0))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function mapAuthError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : String(err ?? '');
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  const haystack = `${code} ${message}`.toLowerCase();

  if (haystack.includes('invalid login credentials') || haystack.includes('invalid_credentials')) {
    return 'E-mail ou senha inválidos. Verifique os dados e tente novamente.';
  }
  if (haystack.includes('email not confirmed') || haystack.includes('email_not_confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique a caixa de entrada para ativar a conta.';
  }
  if (haystack.includes('rate limit') || haystack.includes('too many')) {
    return 'Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.';
  }
  if (haystack.includes('user already registered') || haystack.includes('user_already_exists')) {
    return 'Este e-mail já está cadastrado.';
  }
  if (haystack.includes('invalid email') || haystack.includes('invalid_email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (haystack.includes('database error querying schema')) {
    return 'O Supabase Auth retornou um erro interno ao consultar o banco. O cadastro e a senha estão válidos; a falha precisa ser verificada nos logs de Auth do projeto Supabase.';
  }
  if (haystack.includes('signups not allowed')) {
    return 'O cadastro de novos usuários está desativado no Supabase.';
  }
  return message || 'Não foi possível autenticar no momento.';
}

export function StatusUpdateView({
  orders,
  isLoading,
  initialProtocol,
  onRefresh,
  onOpenPrint,
  onGenerateCI,
  onOrderUpdated,
  onOrderDeleted,
}: StatusUpdateViewProps) {
  const {
    user,
    authReady,
    staffProfile,
    isCheckingStaff,
    staffError,
    signInWithEmail,
    sendResetPassword,
    sendVerification,
    logout,
    getIdToken,
  } = useAuth();

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authAction, setAuthAction] = useState<'login' | 'reset' | null>(null);
  const authBusy = authAction !== null;
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationErr, setVerificationErr] = useState<string | null>(null);

  // Orders filter & selection
  const [query, setQuery] = useState(initialProtocol || '');
  const [disciplineFilter, setDisciplineFilter] = useState<'all' | Discipline>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [sortBySla, setSortBySla] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [overdueBannerExpanded, setOverdueBannerExpanded] = useState(true);
  const [selectedProtocol, setSelectedProtocol] = useState<string | null>(
    initialProtocol || null
  );

  // Status update form
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Em Triagem');
  const [nextPriority, setNextPriority] = useState<PriorityLevel>('Normal');
  const [priorityJustification, setPriorityJustification] = useState('');
  const [techName, setTechName] = useState('');
  const [techNote, setTechNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [updateErr, setUpdateErr] = useState<string | null>(null);

  // Delete OS with mandatory reason
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  // Master staff management
  const [staffList, setStaffList] = useState<StaffEntry[]>([]);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [staffActionMsg, setStaffActionMsg] = useState<string | null>(null);
  const [staffBusy, setStaffBusy] = useState(false);

  useEffect(() => {
    if (initialProtocol) {
      setSelectedProtocol(initialProtocol);
      setQuery(initialProtocol);
    }
  }, [initialProtocol]);

  const loadStaffList = useCallback(async () => {
    if (!staffProfile?.isMaster) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/admin/staff', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setStaffList(Array.isArray(json.staff) ? json.staff : []);
      }
    } catch {
      // ignore transient errors
    }
  }, [getIdToken, staffProfile?.isMaster]);

  useEffect(() => {
    if (staffProfile?.isMaster) {
      void loadStaffList();
    }
  }, [staffProfile?.isMaster, loadStaffList]);

  const filtered = orders.filter((order) => {
    if (disciplineFilter !== 'all' && order.discipline !== disciplineFilter) {
      return false;
    }
    if (statusFilter !== 'all' && order.status !== statusFilter) {
      return false;
    }
    if (onlyOverdue && getSlaStatus(order.createdAt, order.priority, order.status).state !== 'overdue') {
      return false;
    }
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      order.protocol.toLowerCase().includes(q) ||
      order.unit.toLowerCase().includes(q) ||
      order.sectorLocation.toLowerCase().includes(q) ||
      order.requesterName.toLowerCase().includes(q) ||
      order.title.toLowerCase().includes(q) ||
      (order.equipmentName || '').toLowerCase().includes(q) ||
      (order.assetTag || '').toLowerCase().includes(q) ||
      (order.serialNumber || '').toLowerCase().includes(q) ||
      (order.manufacturer || '').toLowerCase().includes(q) ||
      (order.model || '').toLowerCase().includes(q) ||
      (order.buildingSpecialty || '').toLowerCase().includes(q)
    );
  });

  const sortedFiltered = sortBySla
    ? [...filtered].sort((a, b) => {
        const slaA = getSlaStatus(a.createdAt, a.priority, a.status).remainingHours;
        const slaB = getSlaStatus(b.createdAt, b.priority, b.status).remainingHours;
        return slaA - slaB;
      })
    : filtered;

  const selectedOrder =
    sortedFiltered.find((o) => o.protocol === selectedProtocol) ||
    sortedFiltered[0] ||
    null;

  useEffect(() => {
    if (selectedOrder) {
      setNextStatus(selectedOrder.status);
      setNextPriority(selectedOrder.priority);
      setPriorityJustification('');
      setTechName(
        selectedOrder.assignedTechnician === 'Aguardando designação'
          ? ''
          : selectedOrder.assignedTechnician
      );
      setTechNote('');
      setUpdateMsg(null);
      setUpdateErr(null);
    }
  }, [selectedOrder?.protocol]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    if (!loginEmail.trim()) {
      setAuthError('Informe seu e-mail institucional.');
      return;
    }
    if (!loginPassword) {
      setAuthError('Informe sua senha.');
      return;
    }
    setAuthAction('login');
    try {
      await signInWithEmail(loginEmail, loginPassword);
      setLoginPassword('');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthAction(null);
    }
  };

  const handleResetPassword = async () => {
    setAuthError(null);
    setAuthMessage(null);
    if (!loginEmail.trim()) {
      setAuthError('Informe o e-mail para enviar a redefinição de senha.');
      return;
    }
    setAuthAction('reset');
    try {
      await sendResetPassword(loginEmail);
      setAuthMessage(
        `Link de redefinição de senha enviado para ${loginEmail.trim()}.`
      );
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthAction(null);
    }
  };

  const handleUpdateProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !user) return;
    setIsUpdating(true);
    setUpdateMsg(null);
    setUpdateErr(null);

    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Sessão expirada. Faça login novamente.');
      }

      const resolvedTechnician =
        techName.trim() || selectedOrder.assignedTechnician;
      const priorityChanged = nextPriority !== selectedOrder.priority;
      const trimmedPriorityJustification = priorityJustification.trim();
      const resolvedNote = techNote.trim();

      const res = await fetch(
        `/api/orders/${encodeURIComponent(selectedOrder.protocol)}/progress`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: nextStatus,
            priority: nextPriority,
            ...(priorityChanged && trimmedPriorityJustification
              ? { priorityJustification: trimmedPriorityJustification }
              : {}),
            assignedTechnician: resolvedTechnician,
            note: resolvedNote,
            actor: techName.trim() || staffProfile?.name || 'Equipe Técnica',
          }),
        }
      );

      const responseText = await res.text();
      let json: { error?: string; order?: MaintenanceOrder };
      try {
        json = JSON.parse(responseText) as { error?: string; order?: MaintenanceOrder };
      } catch {
        throw new Error(
          `O servidor retornou uma resposta inválida ao atualizar o status (HTTP ${res.status}). Tente novamente e, se persistir, verifique a configuração da API.`
        );
      }
      if (!res.ok) {
        throw new Error(json.error || 'Falha ao atualizar status.');
      }
      if (!json.order) {
        throw new Error('A resposta do servidor não incluiu a ordem atualizada.');
      }

      onOrderUpdated(json.order);

      // Auditoria é server-side (maintenance_audit via API).

      setTechNote('');
      setPriorityJustification('');
      setNextPriority(json.order.priority);
      setUpdateMsg(
        priorityChanged
          ? `OS ${selectedOrder.protocol} atualizada para "${nextStatus}" e prioridade alterada para "${json.order.priority}".`
          : `OS ${selectedOrder.protocol} atualizada para "${nextStatus}".`
      );
    } catch (err) {
      setUpdateErr(
        err instanceof Error ? err.message : 'Erro ao atualizar andamento.'
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!selectedOrder || !staffProfile?.authorized) return;
    const trimmedReason = deleteReason.trim();
    if (trimmedReason.length < 5) {
      setDeleteErr('Informe o motivo da exclusão (mínimo 5 caracteres).');
      return;
    }

    setIsDeleting(true);
    setDeleteErr(null);

    try {
      const token = await getIdToken();
      if (!token) {
        setDeleteErr('Sessão expirada. Faça login novamente.');
        return;
      }

      const res = await fetch(
        `/api/orders/${encodeURIComponent(selectedOrder.protocol)}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ reason: trimmedReason }),
        }
      );

      const responseText = await res.text();
      let json: { error?: string; deleted?: boolean } = {};
      try {
        json = JSON.parse(responseText) as { error?: string; deleted?: boolean };
      } catch {
        throw new Error(
          res.ok
            ? 'Resposta inválida do servidor.'
            : `Erro ${res.status} ao excluir a Ordem de Serviço.`
        );
      }
      if (!res.ok) {
        throw new Error(json.error || 'Falha ao excluir a Ordem de Serviço.');
      }

      const deletedProtocol = selectedOrder.protocol;
      setConfirmDeleteOpen(false);
      setDeleteReason('');
      setSelectedProtocol(null);
      if (onOrderDeleted) {
        onOrderDeleted(deletedProtocol);
      } else {
        onRefresh();
      }
      setUpdateMsg(`OS ${deletedProtocol} excluída. Motivo: ${trimmedReason}`);
    } catch (err) {
      setDeleteErr(
        err instanceof Error ? err.message : 'Erro ao excluir Ordem de Serviço.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffEmail.trim()) return;
    setStaffBusy(true);
    setStaffActionMsg(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: newStaffEmail.trim(),
          name: newStaffName.trim(),
          password: newStaffPassword,
        }),
      });
      const responseText = await res.text();
      let json: { error?: string; staff?: StaffEntry[] };
      try {
        json = JSON.parse(responseText) as { error?: string; staff?: StaffEntry[] };
      } catch {
        throw new Error(`A API de gerenciamento da equipe não retornou JSON (HTTP ${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(json.error || 'Erro ao autorizar usuário.');
      }
      setStaffList(json.staff || []);
      setNewStaffEmail('');
      setNewStaffName('');
      setNewStaffPassword('');
      setStaffActionMsg('Conta criada e usuário autorizado.');
    } catch (err) {
      setStaffActionMsg(
        err instanceof Error ? err.message : 'Falha ao adicionar usuário.'
      );
    } finally {
      setStaffBusy(false);
    }
  };

  const handleRemoveStaff = async (email: string) => {
    if (!window.confirm(`Remover "${email}" da equipe autorizada?`)) {
      return;
    }
    setStaffBusy(true);
    setStaffActionMsg(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(
        `/api/admin/staff/${encodeURIComponent(email)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const responseText = await res.text();
      let json: { error?: string; staff?: StaffEntry[] };
      try {
        json = JSON.parse(responseText) as { error?: string; staff?: StaffEntry[] };
      } catch {
        throw new Error(`A API de gerenciamento da equipe não retornou JSON (HTTP ${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(json.error || 'Erro ao remover membro.');
      }
      setStaffList(json.staff || []);
      setStaffActionMsg('Membro removido da equipe.');
    } catch (err) {
      setStaffActionMsg(
        err instanceof Error ? err.message : 'Falha ao remover membro.'
      );
    } finally {
      setStaffBusy(false);
    }
  };

  // 1. Auth booting state
  if (!authReady || (user && isCheckingStaff && !staffProfile)) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <div className="h-5 w-48 bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
      </div>
    );
  }

  // 2. Unauthenticated Login Gate
  if (!user) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
          <div className="p-2.5 rounded-md bg-[#0F4C81]/10 text-[#0F4C81] shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Acesso Restrito · Atualizar Status
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Área exclusiva para a equipe de manutenção e almoxarifado registrar andamentos nas Ordens de Serviço.
            </p>
          </div>
        </div>

        <form onSubmit={handleEmailLogin} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              E-mail institucional
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => {
                setLoginEmail(e.target.value);
                setAuthError(null);
              }}
              placeholder="nome@cambe.pr.gov.br"
              className="w-full text-sm text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[42px] focus:outline-none focus:border-[#0F4C81]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Senha
              </label>
              <button
                type="button"
                onClick={handleResetPassword}
                disabled={authBusy}
                className="text-[11px] font-medium text-[#0F4C81] hover:underline disabled:opacity-60 cursor-pointer"
              >
                {authAction === 'reset' ? 'Enviando link...' : 'Esqueci minha senha'}
              </button>
            </div>
            <input
              id="auth-password"
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => {
                setLoginPassword(e.target.value);
                setAuthError(null);
              }}
              placeholder="Digite sua senha"
              className="w-full text-sm text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[42px] focus:outline-none focus:border-[#0F4C81]"
            />
          </div>

          {authError ? (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md p-3"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          ) : null}

          {authMessage ? (
            <div className="flex items-start gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authMessage}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {authAction === 'login' ? 'Autenticando...' : 'Entrar no Painel de Atualização'}
          </button>
        </form>

      </div>
    );
  }

  // 3. Authenticated but NOT authorized staff
  if (!staffProfile?.authorized) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Acesso não autorizado
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              A conta <strong className="text-slate-900">{user.email}</strong> está autenticada, mas não possui permissão para atualizar Ordens de Serviço.
            </p>
            {staffError ? (
              <p className="text-xs text-red-700 mt-2">{staffError}</p>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sair e Entrar com Outra Conta</span>
        </button>
      </div>
    );
  }

  const slaEntries = orders.map((order) => ({
    order,
    sla: getSlaStatus(order.createdAt, order.priority, order.status),
  }));

  const overdueOrders = slaEntries
    .filter(({ sla }) => sla.state === 'overdue')
    .sort((a, b) => a.sla.remainingHours - b.sla.remainingHours);

  const warningCount = slaEntries.filter(({ sla }) => sla.state === 'warning').length;

  const mostOverdueLabel = overdueOrders[0]
    ? (() => {
        const hrs = Math.max(1, Math.round(Math.abs(overdueOrders[0].sla.remainingHours)));
        return hrs >= 48 ? `${Math.round(hrs / 24)} dias` : `${hrs}h`;
      })()
    : '';

  const emergencyOverdueCount = overdueOrders.filter(
    ({ order }) => order.priority === 'Emergência'
  ).length;
  const highOverdueCount = overdueOrders.filter(
    ({ order }) => order.priority === 'Alta'
  ).length;

  const handleToggleOnlyOverdue = () => {
    setOnlyOverdue((prev) => {
      const next = !prev;
      if (next && statusFilter === 'Concluída') {
        setStatusFilter('all');
      }
      return next;
    });
  };

  // Status counts for authorized team queue
  const countByStatus = ORDER_STATUS_STEPS.reduce(
    (acc, step) => {
      acc[step] = orders.filter((o) => o.status === step).length;
      return acc;
    },
    {} as Record<OrderStatus, number>
  );

  // 4. Authorized Staff Management Workspace
  return (
    <div className="space-y-5">
      {overdueOrders.length > 0 ? (
        <section
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-red-300 bg-white overflow-hidden shadow-xs"
        >
          {/* Solid red critical header */}
          <div className="bg-red-700 text-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight">
                  {overdueOrders.length}{' '}
                  {overdueOrders.length === 1
                    ? 'serviço com SLA vencido exige atenção'
                    : 'serviços com SLA vencido exigem atenção'}
                </h2>
                <p className="text-xs text-red-100 mt-0.5">
                  Maior atraso: <strong className="text-white">{mostOverdueLabel}</strong>
                  {emergencyOverdueCount > 0 ? (
                    <> · {emergencyOverdueCount} emergência</>
                  ) : null}
                  {highOverdueCount > 0 ? (
                    <> · {highOverdueCount} alta</>
                  ) : null}
                  {warningCount > 0 ? (
                    <> · {warningCount} vencendo em breve</>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleOnlyOverdue}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  onlyOverdue
                    ? 'bg-red-900/60 text-white border border-white/50 hover:bg-red-900/80'
                    : 'bg-white text-red-800 hover:bg-red-50 shadow-xs'
                }`}
              >
                {onlyOverdue
                  ? `Mostrar todas (${orders.length})`
                  : `Filtrar só atrasadas (${overdueOrders.length})`}
              </button>
              <button
                type="button"
                onClick={() => setOverdueBannerExpanded((v) => !v)}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white border border-white/35 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                aria-expanded={overdueBannerExpanded}
              >
                <span>{overdueBannerExpanded ? 'Ocultar' : 'Expandir lista'}</span>
                {overdueBannerExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Actionable cards */}
          {overdueBannerExpanded ? (
            <div className="p-3 bg-red-50/60 grid grid-cols-1 gap-2">
              {overdueOrders.map(({ order, sla }) => {
                const isUrgentPriority =
                  order.priority === 'Emergência' || order.priority === 'Alta';
                const targetHours = slaHoursForPriority(order.priority);
                return (
                  <div
                    key={order.protocol}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border bg-white p-3 border-l-4 ${
                      isUrgentPriority
                        ? 'border-red-200 border-l-red-600'
                        : 'border-amber-200 border-l-amber-500'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                            isUrgentPriority
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {sla.label}
                        </span>
                        <strong className="font-mono-tabular text-xs text-slate-900">
                          {order.protocol}
                        </strong>
                        <span className="text-[11px] font-medium text-slate-500">
                          Prioridade {order.priority} (prazo {targetHours}h)
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {order.title || order.description} · {order.unit}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Status: <span className="font-semibold">{order.status}</span> · Aberta em{' '}
                        <span className="font-mono-tabular font-semibold">{order.createdAt}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProtocol(order.protocol);
                        if (query.trim() && query.trim() !== order.protocol) {
                          setQuery('');
                        }
                      }}
                      className="inline-flex items-center justify-center min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 hover:border-[#0F4C81] hover:text-[#0F4C81] hover:bg-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                    >
                      Abrir e atualizar →
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Authenticated Session Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md bg-emerald-50 text-emerald-700 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">
                  Gestão e Atualização de Status
                </h1>
                <span className="text-[11px] font-semibold text-[#0F4C81] border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-2 py-0.5 rounded">
                  {staffProfile.isMaster ? 'Usuário Master' : 'Equipe Técnica'}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Conectado como <strong className="text-slate-900">{staffProfile.email}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Atualizar Lista</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>

        {!user.email_confirmed_at ? (
                  <div className="flex flex-col gap-2 bg-amber-50 border border-amber-200 rounded-md px-3.5 py-2.5 text-xs text-amber-900">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span>
                        Seu e-mail ainda não está confirmado no Supabase. Para sincronizar registros de auditoria, confirme o link de verificação.
                      </span>
                      <button
                        type="button"
                        disabled={verificationSent}
                        onClick={async () => {
                          setVerificationErr(null);
                          try {
                            await sendVerification();
                            setVerificationSent(true);
                          } catch (err) {
                            setVerificationErr(mapAuthError(err));
                          }
                        }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-white border border-amber-300 rounded hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>
                  {verificationSent ? 'E-mail de verificação enviado' : 'Enviar verificação'}
                </span>
              </button>
            </div>
            {verificationErr ? (
              <p className="text-[11px] font-medium text-red-700">{verificationErr}</p>
            ) : null}
          </div>
        ) : null}

        {/* Queue Status Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
          {ORDER_STATUS_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === step ? 'all' : step))
              }
              className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                statusFilter === step
                  ? 'border-[#0F4C81] bg-[#0F4C81]/[0.05]'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-600 truncate">
                {step}
              </div>
              <div className="font-mono-tabular text-lg font-bold text-slate-900 mt-0.5">
                {countByStatus[step]}
              </div>
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por protocolo, unidade, equipamento, patrimônio ou solicitante..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81] min-h-[42px]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200 shrink-0 overflow-x-auto">
            {(
              [
                ['all', 'Todas'],
                ['predial', 'Predial'],
                ['equipamento_medico', 'Equip. Médicos'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setDisciplineFilter(val)}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  disciplineFilter === val
                    ? 'bg-white text-[#0F4C81] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSortBySla((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              sortBySla
                ? 'bg-red-50 border-red-300 text-red-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{sortBySla ? 'Ordenado por SLA' : 'Mais urgentes / SLA'}</span>
          </button>

          {overdueOrders.length > 0 || onlyOverdue ? (
            <button
              type="button"
              onClick={handleToggleOnlyOverdue}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                onlyOverdue
                  ? 'bg-red-600 border-red-700 text-white hover:bg-red-700'
                  : 'bg-red-50 border-red-300 text-red-800 hover:bg-red-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Só atrasadas ({overdueOrders.length})</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Orders & Update Workspace */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-lg py-12 px-6 text-center">
          <h2 className="text-base font-bold text-slate-900">
            Nenhuma Ordem de Serviço encontrada
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {orders.length === 0
              ? 'Ainda não há solicitações cadastradas para atualização.'
              : 'Ajuste os filtros ou a busca para visualizar as ordens.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Orders List */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Protocolo</th>
                    <th className="py-2.5 px-3 font-semibold">Ocorrência / Unidade</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Prioridade</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedFiltered.map((order) => {
                    const isSelected = selectedOrder?.protocol === order.protocol;
                    const sla = getSlaStatus(order.createdAt, order.priority, order.status);
                    const isSlaOverdue = sla.state === 'overdue';
                    const isSlaWarning = sla.state === 'warning';
                    const rowHighlightClass = isSelected
                      ? isSlaOverdue
                        ? 'bg-red-50/90'
                        : isSlaWarning
                        ? 'bg-amber-50/90'
                        : 'bg-[#0F4C81]/[0.06]'
                      : isSlaOverdue
                      ? 'bg-red-50/50 hover:bg-red-50/80'
                      : isSlaWarning
                      ? 'bg-amber-50/50 hover:bg-amber-50/80'
                      : 'hover:bg-slate-50';
                    const leftBorderClass = isSlaOverdue
                      ? 'border-l-4 border-l-red-600'
                      : isSlaWarning
                      ? 'border-l-4 border-l-amber-500'
                      : 'border-l-4 border-l-transparent';
                    const slaBadgeClass =
                      sla.state === 'overdue'
                        ? 'bg-red-600 text-white border-red-700 font-bold'
                        : sla.state === 'warning'
                        ? 'bg-amber-100 text-amber-900 border-amber-300 font-bold'
                        : sla.state === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold'
                        : 'bg-slate-100 text-slate-600 border-slate-200 font-semibold';
                    return (
                      <tr
                        key={order.protocol}
                        onClick={() => setSelectedProtocol(order.protocol)}
                        className={`cursor-pointer transition-colors ${rowHighlightClass}`}
                      >
                        <td className={`py-3 px-3 align-top whitespace-nowrap ${leftBorderClass}`}>
                          <div className="font-mono-tabular font-bold text-[#0F4C81]">
                            {order.protocol}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500 mt-0.5">
                            {order.createdAt}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top min-w-[200px]">
                          <div className="font-semibold text-slate-900">
                            {order.title}
                          </div>
                          <div className="text-slate-600 mt-0.5">
                            {order.discipline === 'predial'
                              ? `Predial · ${order.buildingSpecialty}`
                              : `Equip. Médico · ${order.equipmentName}`}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {order.unit} — {order.sectorLocation}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap font-medium text-slate-800">
                          <div>{order.priority}</div>
                          {sla.state !== 'completed' ? (
                            <span
                              className={`inline-flex items-center mt-1 px-2 py-0.5 text-[10px] rounded-full border ${slaBadgeClass}`}
                            >
                              {sla.label}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span className={`font-semibold ${STATUS_TEXT_STYLE[order.status]}`}>
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Panel: Technical Update Form & Timeline */}
          {selectedOrder ? (
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Ordem Selecionada
                  </div>
                  <h2 className="font-mono-tabular text-lg font-bold text-[#0F4C81]">
                    {selectedOrder.protocol}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedOrder.unit} · {selectedOrder.sectorLocation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                  <a
                    href={buildWhatsAppShareUrl(selectedOrder)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Compartilhar resumo e link no WhatsApp"
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>

                  {onGenerateCI && selectedOrder.discipline === 'predial' ? (
                    <button
                      type="button"
                      onClick={() => onGenerateCI(selectedOrder)}
                      title="Abrir Projeto C.I. pré-preenchido com os dados desta OS"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#146C2E] bg-emerald-50 border border-emerald-300 rounded-md hover:bg-emerald-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Gerar C.I.</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onOpenPrint(selectedOrder)}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir</span>
                  </button>
                </div>
              </div>

              {selectedOrder.photos && selectedOrder.photos.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-600">
                    Fotos anexadas ({selectedOrder.photos.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedOrder.photos.map((photo) => (
                      <a
                        key={photo.id}
                        href={photo.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-16 h-16 rounded-md overflow-hidden border border-slate-300 bg-slate-100"
                        title={`Abrir ${photo.name}`}
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.name}
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleUpdateProgress} className="space-y-3.5">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#0F4C81]" />
                  <span>Atualizar Andamento da OS</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="mgmt-status"
                      className="block text-[11px] font-semibold text-slate-600 mb-1"
                    >
                      Novo Status
                    </label>
                    <select
                      id="mgmt-status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                      className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-2 min-h-[38px]"
                    >
                      {ORDER_STATUS_STEPS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="mgmt-priority"
                      className="block text-[11px] font-semibold text-slate-600 mb-1"
                    >
                      Prioridade
                    </label>
                    <select
                      id="mgmt-priority"
                      value={nextPriority}
                      onChange={(e) => {
                        const value = e.target.value as PriorityLevel;
                        setNextPriority(value);
                        if (value === selectedOrder.priority) {
                          setPriorityJustification('');
                        }
                      }}
                      className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-2 min-h-[38px]"
                    >
                      {PRIORITY_MATRIX.map(({ level }) => (
                        <option key={level} value={level}>
                          {level} (até {slaHoursForPriority(level)}h)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {nextPriority !== selectedOrder.priority ? (
                  <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="mgmt-priority-justification"
                        className="text-[11px] font-semibold text-amber-900"
                      >
                        Justificativa da Alteração de Prioridade (opcional)
                      </label>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {selectedOrder.priority} → {nextPriority}
                      </span>
                    </div>
                    <textarea
                      id="mgmt-priority-justification"
                      rows={2}
                      maxLength={500}
                      placeholder="Ex.: Impacto assistencial reavaliado após triagem técnica..."
                      value={priorityJustification}
                      onChange={(e) => setPriorityJustification(e.target.value)}
                      className="w-full text-xs text-slate-900 bg-white border border-amber-300 rounded-md px-2.5 py-2 resize-y focus:outline-none focus:border-amber-600"
                    />
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="mgmt-tech"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Técnico / Empresa
                  </label>
                  <input
                    id="mgmt-tech"
                    type="text"
                    placeholder="Nome do responsável"
                    value={techName}
                    onChange={(e) => setTechName(e.target.value)}
                    className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-2 min-h-[38px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mgmt-note"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Parecer / Observação Técnica
                  </label>
                  <textarea
                    id="mgmt-note"
                    rows={3}
                    placeholder="Descreva o diagnóstico, providências tomadas ou motivo de aguardo..."
                    value={techNote}
                    onChange={(e) => setTechNote(e.target.value)}
                    className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-2 resize-y"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_TECH_NOTES.map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setTechNote(tpl)}
                        className="px-2 py-1 text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded hover:border-[#0F4C81] hover:text-[#0F4C81] cursor-pointer text-left"
                      >
                        {tpl}
                      </button>
                    ))}
                  </div>
                </div>

                {updateErr ? (
                  <div className="flex items-start gap-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded px-2.5 py-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{updateErr}</span>
                  </div>
                ) : null}

                {updateMsg ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{updateMsg}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isUpdating}
                  className="w-full min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isUpdating
                    ? 'Salvando atualização...'
                    : nextPriority !== selectedOrder.priority
                    ? 'Salvar Atualização (Status e Prioridade)'
                    : 'Salvar Atualização de Status'}
                </button>
              </form>

              {/* Delete OS (Restricted Area, Mandatory Reason) */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                {!confirmDeleteOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteOpen(true);
                      setDeleteErr(null);
                    }}
                    className="w-full min-h-[38px] px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir OS</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200 space-y-2.5">
                    <div className="text-xs font-bold text-red-900 flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Confirmar exclusão de {selectedOrder.protocol}</span>
                    </div>
                    <div>
                      <label
                        htmlFor="delete-os-reason"
                        className="block text-[11px] font-semibold text-red-900 mb-1"
                      >
                        Motivo da exclusão * (obrigatório)
                      </label>
                      <textarea
                        id="delete-os-reason"
                        rows={2}
                        value={deleteReason}
                        onChange={(e) => {
                          setDeleteReason(e.target.value);
                          setDeleteErr(null);
                        }}
                        placeholder="Ex.: Chamado aberto em duplicidade ou erro de preenchimento..."
                        className="w-full text-xs text-slate-900 bg-white border border-red-300 rounded-md px-2.5 py-2 resize-y"
                      />
                    </div>
                    {deleteErr ? (
                      <div className="text-[11px] font-medium text-red-800">
                        {deleteErr}
                      </div>
                    ) : null}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isDeleting || deleteReason.trim().length < 5}
                        onClick={() => void handleDeleteOrder()}
                        className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => {
                          setConfirmDeleteOpen(false);
                          setDeleteReason('');
                          setDeleteErr(null);
                        }}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 mb-2.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0F4C81]" />
                  <span>Histórico de Movimentações</span>
                </h3>
                <ol className="space-y-2.5 border-l border-slate-200 ml-2 pl-4">
                  {[...(selectedOrder.timeline || [])].reverse().map((evt) => (
                    <li key={evt.id} className="text-xs">
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        {evt.at}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className={`font-semibold ${STATUS_TEXT_STYLE[evt.status]}`}>
                        {evt.status}
                      </span>
                      <p className="text-slate-700 mt-0.5 leading-snug">{evt.note}</p>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Por: {evt.actor}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          ) : null}
        </div>
      )}

      {/* Master User Staff Authorization Management */}
      {staffProfile.isMaster ? (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F4C81]" />
              <span>Usuários Autorizados a Atualizar Status (Master)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Cadastre o e-mail, nome e uma senha inicial. O usuário autorizado poderá entrar com esses dados.
            </p>
          </div>

          <form
            onSubmit={handleAddStaff}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 items-end"
          >
            <div>
              <label
                htmlFor="staff-email"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                E-mail do membro
              </label>
              <input
                id="staff-email"
                type="email"
                required
                placeholder="tecnico@cambe.pr.gov.br"
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[38px]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-name"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Nome / Setor
              </label>
              <input
                id="staff-name"
                type="text"
                placeholder="Ex.: João · Manutenção Predial"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[38px]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Senha inicial
              </label>
              <input
                id="staff-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
                value={newStaffPassword}
                onChange={(e) => setNewStaffPassword(e.target.value)}
                className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[38px]"
              />
            </div>

            <button
              type="submit"
              disabled={staffBusy}
              className="min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              Criar usuário
            </button>
          </form>

          {staffActionMsg ? (
            <p className="text-xs font-medium text-[#0F4C81]">{staffActionMsg}</p>
          ) : null}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
            {staffList.map((member) => (
              <div
                key={member.email}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {member.name}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-slate-500 truncate">
                    {member.email} · {member.role === 'master' ? 'Master' : 'Equipe Técnica'}
                  </div>
                </div>
                {member.role !== 'master' ? (
                  <button
                    type="button"
                    disabled={staffBusy}
                    onClick={() => void handleRemoveStaff(member.email)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {staffProfile.isMaster ? (
        <AuditPanel
          getIdToken={getIdToken}
          onOrderRestored={() => onRefresh()}
        />
      ) : null}
    </div>
  );
}
