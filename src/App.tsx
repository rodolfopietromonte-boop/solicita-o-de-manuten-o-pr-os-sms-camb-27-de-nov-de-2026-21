import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { PrintableOrderView } from './components/PrintableOrderView';
import { RequestFormView } from './components/RequestFormView';
import { StatusLookupView } from './components/StatusLookupView';
import { StatusUpdateView } from './components/StatusUpdateView';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { IosInstallBanner } from './components/IosInstallBanner';
import { AppDownloadFooter } from './components/AppDownloadButtons';
import { useAuth } from './contexts/AuthContext';
import { getSlaStatus } from '../lib/domain';
import type { MaintenanceOrder } from './types/maintenance';

const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const CIWorkspace = lazy(() =>
  import('./components/CIWorkspace').then((m) => ({ default: m.CIWorkspace }))
);

function TabLoadingFallback() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
      Carregando módulo...
    </div>
  );
}

export default function App() {
  const { staffProfile, getIdToken } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('request');
  const [orders, setOrders] = useState<MaintenanceOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [printableOrder, setPrintableOrder] = useState<MaintenanceOrder | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [focusedStatusProtocol, setFocusedStatusProtocol] = useState<string | null>(null);
  const [ciSourceOrder, setCiSourceOrder] = useState<MaintenanceOrder | null>(null);
  const processedDeepLinkRef = useRef(false);

  // Redirect away from restricted or empty tabs on logout / state change
  useEffect(() => {
    if ((activeTab === 'dashboard' || activeTab === 'ci') && !staffProfile?.authorized) {
      setActiveTab('update');
    } else if (activeTab === 'print' && !printableOrder) {
      setActiveTab('request');
    }
  }, [activeTab, staffProfile?.authorized, printableOrder]);

  // A lista completa de OS é restrita: só busca com token de staff e
  // limpa a lista ao deslogar (público usa public-summary/consulta mínima).
  const fetchOrders = useCallback(async () => {
    if (!staffProfile?.authorized) {
      setOrders([]);
      return;
    }
    setIsLoadingOrders(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setOrders([]);
        return;
      }
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setOrders(Array.isArray(json.orders) ? json.orders : []);
      } else if (res.status === 401) {
        setOrders([]);
      }
    } catch {
      // Keep current list on transient network failure
    } finally {
      setIsLoadingOrders(false);
    }
  }, [getIdToken, staffProfile?.authorized]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  // Deep-link from QR Code (?os=OS-2026-XXXX) — process once and clean query param
  useEffect(() => {
    if (processedDeepLinkRef.current) return;
    try {
      const url = new URL(window.location.href);
      const osParam = url.searchParams.get('os')?.trim().toUpperCase();
      if (osParam) {
        processedDeepLinkRef.current = true;
        setFocusedStatusProtocol(osParam);
        setActiveTab(staffProfile?.authorized ? 'update' : 'status');
        url.searchParams.delete('os');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // Ignore invalid URL search params
    }
  }, [staffProfile?.authorized]);

  const handleOrderCreated = (newOrder: MaintenanceOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    setPrintableOrder(newOrder);
    setFocusedStatusProtocol(newOrder.protocol);
    setJustSubmitted(true);
    setActiveTab('print');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPrintForOrder = (order: MaintenanceOrder) => {
    setPrintableOrder(order);
    setJustSubmitted(false);
    setActiveTab('print');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOrderUpdated = (updated: MaintenanceOrder) => {
    setOrders((prev) =>
      prev.map((o) => (o.protocol === updated.protocol ? updated : o))
    );
    if (printableOrder?.protocol === updated.protocol) {
      setPrintableOrder(updated);
    }
  };

  const handleOrderDeleted = (protocol: string) => {
    setOrders((prev) => prev.filter((o) => o.protocol !== protocol));
    if (printableOrder?.protocol === protocol) {
      setPrintableOrder(null);
    }
    if (focusedStatusProtocol === protocol) {
      setFocusedStatusProtocol(null);
    }
  };

  const handleGoToStatus = (protocol?: string) => {
    if (protocol) setFocusedStatusProtocol(protocol);
    setActiveTab('status');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToUpdate = (protocol?: string) => {
    if (protocol) setFocusedStatusProtocol(protocol);
    setActiveTab('update');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const overdueOrdersCount = staffProfile?.authorized
    ? orders.filter((order) => getSlaStatus(order.createdAt, order.priority, order.status).state === 'overdue').length
    : 0;

  return (
    <div id="top" className="min-h-screen flex flex-col print:block bg-[#f4f7f5] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
        }}
        totalOrders={orders.length}
        overdueCount={overdueOrdersCount}
        hasPrintableOrder={Boolean(printableOrder)}
        onPrintCurrent={() => window.print()}
      />

      <main className="w-full flex-1 max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 pb-8 print:p-0 print:max-w-none">
        {activeTab === 'request' ? (
          <RequestFormView
            orders={orders}
            onOrderCreated={handleOrderCreated}
            onGoToStatus={(protocol) => handleGoToStatus(protocol)}
            onOpenPrint={handleOpenPrintForOrder}
          />
        ) : null}

        {activeTab === 'status' ? (
          <StatusLookupView
            orders={orders}
            isLoading={isLoadingOrders}
            initialProtocol={focusedStatusProtocol}
            onProtocolChange={setFocusedStatusProtocol}
            onRefresh={() => void fetchOrders()}
            onOpenPrint={handleOpenPrintForOrder}
            onGoToUpdateTab={(protocol) => handleGoToUpdate(protocol)}
            onGoToNewRequest={() => setActiveTab('request')}
          />
        ) : null}

        {activeTab === 'update' ? (
          <StatusUpdateView
            orders={orders}
            isLoading={isLoadingOrders}
            initialProtocol={focusedStatusProtocol}
            onRefresh={() => void fetchOrders()}
            onOpenPrint={handleOpenPrintForOrder}
            onGenerateCI={(order) => {
              setCiSourceOrder(order);
              setActiveTab('ci');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={handleOrderDeleted}
          />
        ) : null}

        {activeTab === 'dashboard' && staffProfile?.authorized ? (
          <Suspense fallback={<TabLoadingFallback />}>
            <DashboardView
              orders={orders}
              isLoading={isLoadingOrders}
              onOpenOrder={(protocol) => handleGoToUpdate(protocol)}
            />
          </Suspense>
        ) : null}

        {activeTab === 'ci' && staffProfile?.authorized ? (
          <Suspense fallback={<TabLoadingFallback />}>
            <CIWorkspace
              sourceOrder={ciSourceOrder}
              onClearSourceOrder={() => setCiSourceOrder(null)}
              onOrderUpdated={handleOrderUpdated}
            />
          </Suspense>
        ) : null}

        {activeTab === 'print' && printableOrder ? (
          <PrintableOrderView
            order={printableOrder}
            justSubmitted={justSubmitted}
            onGoToStatus={(protocol) => handleGoToStatus(protocol)}
            onCreateAnother={() => setActiveTab('request')}
          />
        ) : null}
      </main>
      <AppDownloadFooter />
      <IosInstallBanner />
    </div>
  );
}
