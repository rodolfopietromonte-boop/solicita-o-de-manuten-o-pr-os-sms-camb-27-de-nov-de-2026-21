import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Lock,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ORDER_STATUS_STEPS } from '../data/catalog';
import { useAuth } from '../contexts/AuthContext';
import type {
  MaintenanceOrder,
  OrderStatus,
  PublicOrderView,
} from '../types/maintenance';

interface StatusLookupViewProps {
  orders: MaintenanceOrder[];
  isLoading: boolean;
  initialProtocol?: string | null;
  onProtocolChange?: (protocol: string | null) => void;
  onRefresh: () => void;
  onOpenPrint: (order: MaintenanceOrder) => void;
  onGoToUpdateTab: (protocol: string) => void;
  onGoToNewRequest: () => void;
}

const STATUS_TEXT_STYLE: Record<OrderStatus, string> = {
  Recebida: 'text-slate-700',
  'Em Triagem': 'text-amber-700',
  'Em Execução': 'text-sky-700',
  'Aguardando Peça': 'text-amber-800',
  Concluída: 'text-emerald-700',
};

type LookedUpOrder = PublicOrderView | MaintenanceOrder;

function isFullOrder(order: LookedUpOrder): order is MaintenanceOrder {
  return 'requesterName' in order && Boolean(order.requesterName);
}

function publicActor(actor: string): string {
  return actor.replace(/\s*\([^)]*@[^)]*\)\s*/g, ' ').trim();
}

function parseProtocolParts(protocol?: string | null): {
  year: string;
  digits: string;
} {
  const currentYear = String(new Date().getFullYear());
  if (!protocol) {
    return { year: currentYear, digits: '' };
  }
  const match = protocol.trim().toUpperCase().match(/^OS-(\d{4})-(\d+)$/);
  if (!match) {
    return { year: currentYear, digits: '' };
  }
  return {
    year: match[1],
    digits: match[2].slice(-4).padStart(4, '0'),
  };
}

export function StatusLookupView({
  orders,
  isLoading,
  initialProtocol,
  onProtocolChange,
  onRefresh,
  onOpenPrint,
  onGoToUpdateTab,
  onGoToNewRequest,
}: StatusLookupViewProps) {
  const { getIdToken, staffProfile } = useAuth();
  const initialParts = parseProtocolParts(initialProtocol);

  const [year, setYear] = useState(initialParts.year);
  const [lastFourDigits, setLastFourDigits] = useState(initialParts.digits);
  const [queriedProtocol, setQueriedProtocol] = useState<string | null>(
    initialProtocol ? initialProtocol.trim().toUpperCase() : null
  );
  const [lookedUpOrder, setLookedUpOrder] = useState<LookedUpOrder | null>(
    () =>
      initialProtocol
        ? orders.find(
            (o) => o.protocol === initialProtocol.trim().toUpperCase()
          ) || null
        : null
  );
  const [isSearching, setIsSearching] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notFoundProtocol, setNotFoundProtocol] = useState<string | null>(null);

  const lookupProtocol = useCallback(
    async (protocol: string) => {
      setIsSearching(true);
      setNotFoundProtocol(null);
      setFormError(null);
      setQueriedProtocol(protocol);
      onProtocolChange?.(protocol);

      try {
        // Público recebe a visão mínima; staff autenticado, a completa.
        const token = staffProfile?.authorized
          ? await getIdToken().catch(() => null)
          : null;
        const res = await fetch(
          `/api/orders/${encodeURIComponent(protocol)}`,
          token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
        );
        if (res.status === 404) {
          const fallback = orders.find((o) => o.protocol === protocol) || null;
          setLookedUpOrder(fallback);
          if (!fallback) setNotFoundProtocol(protocol);
          return;
        }
        if (res.ok) {
          const json = await res.json();
          if (json.order) {
            setLookedUpOrder(json.order as LookedUpOrder);
            return;
          }
        }
        const fallback =
          orders.find((o) => o.protocol === protocol) || null;
        setLookedUpOrder(fallback);
        if (!fallback) {
          setFormError(
            `Não foi possível consultar o protocolo no servidor (HTTP ${res.status}). Tente novamente em instantes.`
          );
        }
      } catch {
        const fallback =
          orders.find((o) => o.protocol === protocol) || null;
        setLookedUpOrder(fallback);
        if (!fallback) {
          setFormError(
            'Não foi possível consultar o protocolo no momento. Verifique sua conexão e tente novamente.'
          );
        }
      } finally {
        setIsSearching(false);
      }
    },
    [getIdToken, orders, staffProfile?.authorized, onProtocolChange]
  );

  useEffect(() => {
    if (initialProtocol) {
      const normalized = initialProtocol.trim().toUpperCase();
      const parts = parseProtocolParts(normalized);
      setYear(parts.year);
      setLastFourDigits(parts.digits);
      void lookupProtocol(normalized);
    }
  }, [initialProtocol, lookupProtocol]);

  useEffect(() => {
    if (queriedProtocol) {
      const updatedInList = orders.find((o) => o.protocol === queriedProtocol);
      if (updatedInList) {
        setLookedUpOrder(updatedInList);
      }
    }
  }, [orders, queriedProtocol]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanYear = year.replace(/\D/g, '');
    const cleanDigits = lastFourDigits.replace(/\D/g, '');

    if (cleanYear.length !== 4) {
      setFormError('Informe o ano com 4 dígitos (ex.: 2026).');
      return;
    }
    if (!cleanDigits || cleanDigits.length > 4) {
      setFormError('Informe os 4 últimos dígitos do protocolo (ex.: 0001).');
      return;
    }

    const paddedDigits = cleanDigits.padStart(4, '0');
    setLastFourDigits(paddedDigits);
    const fullProtocol = `OS-${cleanYear}-${paddedDigits}`;
    void lookupProtocol(fullProtocol);
  };

  const handleClear = () => {
    setLastFourDigits('');
    setQueriedProtocol(null);
    setLookedUpOrder(null);
    setNotFoundProtocol(null);
    setFormError(null);
    onProtocolChange?.(null);
  };

  const previewProtocol = `OS-${year.padEnd(4, '_').slice(0, 4)}-${(
    lastFourDigits || '____'
  ).padStart(lastFourDigits ? 4 : 0, '0')}`;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Protocol Lookup Card (Year + Last 4 Digits Only) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Consulta de Status de Manutenção
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Informe somente o ano e os 4 últimos dígitos do protocolo para acompanhar o andamento da Ordem de Serviço.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-3">
            <label
              htmlFor="lookup-year"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Ano do Protocolo <span className="text-red-600">*</span>
            </label>
            <input
              id="lookup-year"
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="2026"
              value={year}
              onChange={(e) => {
                setYear(e.target.value.replace(/\D/g, '').slice(0, 4));
                setFormError(null);
              }}
              className="w-full font-mono-tabular text-sm text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[42px] focus:outline-none focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15"
            />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="lookup-digits"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              4 Últimos Dígitos do Protocolo <span className="text-red-600">*</span>
            </label>
            <input
              id="lookup-digits"
              type="text"
              maxLength={14}
              placeholder="Ex.: 0001 ou OS-2026-0001"
              value={lastFourDigits}
              onChange={(e) => {
                const raw = e.target.value.trim().toUpperCase();
                const fullMatch = raw.match(/OS-(\d{4})-(\d{1,4})/);
                if (fullMatch) {
                  setYear(fullMatch[1]);
                  setLastFourDigits(fullMatch[2].padStart(4, '0'));
                } else {
                  setLastFourDigits(raw.replace(/\D/g, '').slice(0, 4));
                }
                setFormError(null);
              }}
              className="w-full font-mono-tabular text-sm text-slate-900 bg-white border border-slate-300 rounded-md px-3 py-2 min-h-[42px] focus:outline-none focus:border-[#146C2E] focus:ring-2 focus:ring-[#146C2E]/15"
            />
          </div>

          <div className="sm:col-span-4 flex items-center gap-2">
            <button
              type="submit"
              disabled={isSearching}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#146C2E] rounded-md hover:bg-[#0f5423] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isSearching ? 'Consultando...' : 'Consultar'}</span>
            </button>

            {queriedProtocol ? (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                Limpar
              </button>
            ) : null}
          </div>
        </form>

        <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <span>
            Protocolo consultado:{' '}
            <strong className="font-mono-tabular text-slate-800">
              {previewProtocol}
            </strong>
          </span>
          <span>Formato padrão: OS-AAAA-0000</span>
        </div>

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        ) : null}
      </div>

      {/* Loading State */}
      {isSearching ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="h-5 w-48 bg-slate-100 rounded" />
          <div className="h-10 w-full bg-slate-100 rounded" />
          <div className="h-24 w-full bg-slate-100 rounded" />
        </div>
      ) : notFoundProtocol ? (
        /* Not Found State */
        <div className="bg-white border border-dashed border-slate-300 rounded-lg py-10 px-6 text-center space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Protocolo{' '}
            <span className="font-mono-tabular text-[#0F4C81]">
              {notFoundProtocol}
            </span>{' '}
            não encontrado
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Confira se o ano e os 4 últimos dígitos estão corretos ou registre uma nova solicitação caso a ordem ainda não tenha sido aberta.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 cursor-pointer"
            >
              Nova Consulta
            </button>
            <button
              type="button"
              onClick={onGoToNewRequest}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] cursor-pointer"
            >
              Abrir Nova Solicitação
            </button>
          </div>
        </div>
      ) : lookedUpOrder ? (
        /* Matched Order Detail & Status Timeline */
        <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Detalhamento da Ordem
              </div>
              <h2 className="font-mono-tabular text-lg font-bold text-[#0F4C81]">
                {lookedUpOrder.protocol}
              </h2>
              <p className="text-xs font-semibold text-slate-900 mt-1">
                {lookedUpOrder.title}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {lookedUpOrder.unit} · {lookedUpOrder.sectorLocation}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onRefresh();
                  void lookupProtocol(lookedUpOrder.protocol);
                }}
                disabled={isLoading || isSearching}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    isLoading || isSearching ? 'animate-spin' : ''
                  }`}
                />
                <span>Atualizar</span>
              </button>

              {isFullOrder(lookedUpOrder) ? (
                <button
                  type="button"
                  onClick={() => onOpenPrint(lookedUpOrder)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Versão p/ Impressão</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* 5-Stage Progress Tracker */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Progresso do Atendimento
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {ORDER_STATUS_STEPS.map((step, idx) => {
                const currentIdx = ORDER_STATUS_STEPS.indexOf(
                  lookedUpOrder.status
                );
                const reached = idx <= currentIdx;
                return (
                  <div key={step} className="space-y-1">
                    <div
                      className={`h-1.5 rounded-sm ${
                        reached ? 'bg-[#0F4C81]' : 'bg-slate-200'
                      }`}
                    />
                    <div
                      className={`text-[10.5px] leading-tight ${
                        step === lookedUpOrder.status
                          ? 'font-bold text-[#0F4C81]'
                          : reached
                          ? 'font-medium text-slate-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {step}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Key Specs */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div>
              <dt className="text-slate-500">Frente Técnica</dt>
              <dd className="font-semibold text-slate-900">
                {lookedUpOrder.discipline === 'predial'
                  ? 'Manutenção Predial'
                  : 'Equipamentos Médicos'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">
                {lookedUpOrder.discipline === 'predial'
                  ? 'Especialidade'
                  : 'Equipamento'}
              </dt>
              <dd className="font-medium text-slate-800">
                {lookedUpOrder.discipline === 'predial'
                  ? lookedUpOrder.buildingSpecialty
                  : lookedUpOrder.equipmentName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Prioridade</dt>
              <dd className="font-semibold text-slate-900">
                {lookedUpOrder.priority}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Protocolo</dt>
              <dd className="font-mono-tabular font-semibold text-slate-900">
                {lookedUpOrder.protocol}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Responsável Técnico</dt>
              <dd className="font-medium text-slate-800">
                {lookedUpOrder.assignedTechnician}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Última Atualização</dt>
              <dd className="font-mono-tabular font-medium text-slate-800">
                {lookedUpOrder.updatedAt}
              </dd>
            </div>
          </dl>

          {/* Visual Status Stepper */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Progresso do Atendimento
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['Recebida', 'Em Triagem', 'Em Execução', 'Aguardando Peça', 'Concluída'] as const).map((st, idx, arr) => {
                const currentIdx = arr.indexOf(lookedUpOrder.status);
                const isDone = currentIdx >= idx;
                const isCurrent = lookedUpOrder.status === st;
                return (
                  <div
                    key={st}
                    className={`rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                      isCurrent
                        ? 'border-[#146C2E] bg-emerald-50 text-[#146C2E] font-bold'
                        : isDone
                        ? 'border-emerald-200 bg-white text-slate-800 font-semibold'
                        : 'border-slate-200 bg-white/60 text-slate-400'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider opacity-75">
                      Etapa {idx + 1}
                    </div>
                    <div className="truncate">{st}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Event Timeline */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 mb-2.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#146C2E]" />
              <span>Histórico de Movimentações</span>
            </h3>
            <ol className="space-y-3 border-l border-slate-200 ml-2 pl-4">
              {[...(lookedUpOrder.timeline || [])].reverse().map((evt) => (
                <li key={evt.id} className="relative text-xs">
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    {evt.at}
                  </span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span className={`font-semibold ${STATUS_TEXT_STYLE[evt.status]}`}>
                    {evt.status}
                  </span>
                  <p className="text-slate-700 mt-0.5 leading-snug">{evt.note}</p>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Por: {publicActor(evt.actor)}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {!isFullOrder(lookedUpOrder) ? (
            <p className="text-xs text-slate-500">
              A impressão completa da Ordem de Serviço está disponível logo
              após a abertura da solicitação ou na área restrita da equipe.
            </p>
          ) : null}

          {/* Protected Status Update Notice */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600 leading-snug">
              Alterações de status são restritas à equipe de manutenção autenticada.
            </p>
            <button
              type="button"
              onClick={() => onGoToUpdateTab(lookedUpOrder.protocol)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#0F4C81] bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Atualizar na Aba Restrita</span>
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
