import { useCallback, useEffect, useState } from 'react';
import { PrintableOrderView } from './components/PrintableOrderView';
import { DashboardView } from './components/DashboardView';
import { CIWorkspace } from './components/CIWorkspace';
import { RequestFormView } from './components/RequestFormView';
import { StatusLookupView } from './components/StatusLookupView';
import { StatusUpdateView } from './components/StatusUpdateView';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { useAuth } from './contexts/AuthContext';
import type { MaintenanceOrder } from './types/maintenance';

export default function App() {
  const { staffProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('request');
  const [orders, setOrders] = useState<MaintenanceOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [printableOrder, setPrintableOrder] = useState<MaintenanceOrder | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [focusedStatusProtocol, setFocusedStatusProtocol] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const json = await res.json();
        setOrders(Array.isArray(json.orders) ? json.orders : []);
      }
    } catch {
      // Keep current list on transient network failure
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  // Deep-link from QR Code (?os=OS-2026-XXXX)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const osParam = params.get('os')?.trim().toUpperCase();
      if (osParam) {
        setFocusedStatusProtocol(osParam);
        setActiveTab(staffProfile?.authorized ? 'update' : 'status');
      }
    } catch {
      // Ignore invalid URL search params
    }
  }, [staffProfile?.authorized]);

  const handleOrderCreated = (newOrder: MaintenanceOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    setPrintableOrder(newOrder);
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

  return (
    <div id="top" className="min-h-screen bg-[#f4f7f5] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'status' && tab !== 'update') {
            setFocusedStatusProtocol(null);
          }
        }}
        totalOrders={orders.length}
        hasPrintableOrder={Boolean(printableOrder)}
        onPrintCurrent={() => window.print()}
      />

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 print:p-0 print:max-w-none">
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
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={handleOrderDeleted}
          />
        ) : null}

        {activeTab === 'dashboard' && staffProfile?.authorized ? (
          <DashboardView
            orders={orders}
            isLoading={isLoadingOrders}
            onOpenOrder={(protocol) => handleGoToUpdate(protocol)}
          />
        ) : null}

        {activeTab === 'ci' && staffProfile?.authorized ? <CIWorkspace /> : null}

        {activeTab === 'print' && printableOrder ? (
          <PrintableOrderView
            order={printableOrder}
            justSubmitted={justSubmitted}
            onGoToStatus={(protocol) => handleGoToStatus(protocol)}
            onCreateAnother={() => setActiveTab('request')}
          />
        ) : null}
      </main>
    </div>
  );
}
