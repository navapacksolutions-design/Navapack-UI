import { lazy, Suspense } from 'react';
import { MachineProduction } from '@erp/pages/MachineProduction';
import { Machines } from '@erp/pages/Machines';
import { ProcessManager } from '@erp/pages/Masters/ProcessManager';
import { ActivityHistory } from '@erp/pages/ActivityHistory';
import { SharedEntriesProvider } from '@erp/context/SharedEntriesContext';
import { CommercialProvider } from '@erp/context/CommercialContext';
import { ProcurementPlanner } from '@erp/pages/ProcurementPlanner';
import { PurchaseOrders, PurchaseOrderEditor, PurchaseOrderDetail } from '@erp/pages/PurchaseOrders';
import { GoodsReceivedNotes, GoodsReceivedNoteEditor, GoodsReceivedNoteDetail } from '@erp/pages/GoodsReceivedNotes';
import { ModelManager } from '@erp/pages/Masters/ModelManager';
import { QuotationsProvider } from '@erp/context/QuotationsContext';
import { QuotationList, QuotationsGuard } from '@erp/pages/Quotations/QuotationList';
import { QuotationDetail } from '@erp/pages/Quotations/QuotationDetail';
import { QuotationEditor } from '@erp/pages/Quotations/QuotationEditor';
import { QuotationSettings } from '@erp/pages/Quotations/QuotationSettings';
import { isQCRole } from '@erp/lib/quality';
import { QualityProvider } from '@erp/context/QualityContext';
import { QualityPage, QualityGuard, RoleDashboard } from '@erp/pages/Quality/QualityPage';
import { InspectionDetail } from '@erp/pages/Quality/InspectionDetail';
import { ModelsProvider } from '@erp/context/ModelsContext';
import { CostingProvider } from '@erp/context/CostingContext';
import { InvoicesProvider } from '@erp/context/InvoicesContext';
import { SalesOrderDetail } from '@erp/pages/SalesOrders/SalesOrderDetail';
import { SalesOrdersProvider } from '@erp/context/SalesOrdersContext';
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@erp/context/AuthContext";
import { AppShell } from "@erp/components/layout/AppShell";
import { Login } from "@erp/pages/Login";
import { Dashboard } from "@erp/pages/Dashboard";
import { SalesOrderList } from "@erp/pages/SalesOrders/SalesOrderList";
import { JobCardList } from "@erp/pages/JobCards/JobCardList";
import { JobCardDetail } from "@erp/pages/JobCards/JobCardDetail";
import { TrackTrace } from "@erp/pages/TrackTrace/ConnectedTrace";
import { StockPage } from "@erp/pages/Stocks/stocks";
import { RawMaterialPage } from "@erp/pages/RawMaterials/RawMaterialPage";
import { InventoryProvider } from "@erp/context/InventoryContext";
import { JobCardsProvider } from "@erp/context/JobCardsContext";
import { ItemRegisterPage } from "@erp/pages/Registers/ItemRegisterPage";
import { ConsumablesPage } from "@erp/pages/Consumables/ConsumablesPage";

import { RecyclingPage } from "@erp/pages/Recycling/RecyclingPage";
import { CostingPage } from "@erp/pages/Costing/CostingPage";
import { MastersPage } from "@erp/pages/Masters/MastersPage";
import { FinanceQualityOverview } from "@erp/pages/FinanceDashboard";
import { AccountingPage } from '@erp/pages/Accounting';
import { FinanceAccessProvider } from '@erp/context/FinanceAccessContext';
import { FinanceRouteGuard } from '@erp/components/finance/FinanceRouteGuard';
import { ERPNextFinanceDashboard } from '@erp/pages/ERPNextFinanceDashboard';
import { SalesLayout, SalesDashboard, SalesLedgerPage, SalesDocumentsPage } from '@erp/pages/Sales/SalesWorkspace';

const FinancePreviewRoutes = import.meta.env.DEV ? lazy(() => import('@erp/pages/FinancePreview/FinancePreviewRoutes')) : null;

function RequireAuth({ children }: { children: React.JSX.Element }) {
  const { user, loading, sessionError, retrySession } = useAuth();
  const location = useLocation();
  if (loading) return <p role="status" className="p-8">Restoring your session…</p>;
  if (sessionError) return <div className="space-y-3 p-8"><p role="alert">{sessionError}</p><button className="rounded border px-4 py-2" onClick={retrySession}>Retry</button></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (isQCRole(user.role) && location.pathname !== "/" && location.pathname !== "/sales" && location.pathname !== "/sales/returns" && location.pathname !== "/finance/erpnext" && !location.pathname.startsWith("/qc") && !location.pathname.startsWith("/job-cards")) return <Navigate to="/qc" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/finance/login" element={<Login key="finance" finance />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={user?.role === "accounts" ? <AccountingPage /> : <RoleDashboard operations={<Dashboard />} />} />
        <Route path="/account-erp" element={<AccountingPage />} />
        <Route path="/finance" element={<AccountingPage />} />
        <Route path="/finance/erpnext" element={<FinanceRouteGuard><ERPNextFinanceDashboard /></FinanceRouteGuard>} />
        <Route path="/finance/quality" element={user?.role==="accounts"?<FinanceQualityOverview/>:<Navigate to="/" replace/>} />
        <Route path="/qc" element={<QualityGuard><QualityPage /></QualityGuard>} />
        <Route path="/qc/inspections/:id" element={<QualityGuard><InspectionDetail /></QualityGuard>} />
        <Route path="/qc/:section" element={<QualityGuard><QualityPage /></QualityGuard>} />
        <Route path="/quotations" element={<QuotationsGuard><QuotationList /></QuotationsGuard>} />
        <Route path="/quotations/settings" element={<QuotationsGuard><QuotationSettings /></QuotationsGuard>} />
        <Route path="/quotations/:id" element={<QuotationsGuard><QuotationDetail /></QuotationsGuard>} />
        <Route path="/quotations/:id/edit" element={<QuotationsGuard><QuotationEditor /></QuotationsGuard>} />
        <Route path="/sales-orders" element={<SalesOrderList />} />
        <Route path="/sales" element={<SalesLayout />}>
          <Route index element={<SalesDashboard />} />
          <Route path="ledger" element={<SalesLedgerPage />} />
          <Route path="returns" element={<SalesDocumentsPage key="returns" kind="return" />} />
          <Route path="credit-notes" element={<SalesDocumentsPage key="credits" kind="credit" />} />
        </Route>
        <Route path="/production-models" element={<ModelManager />} />
        <Route path="/production-processes" element={<ProcessManager />} />
        <Route path="/purchase-orders" element={<PurchaseOrders />} />
        <Route path="/goods-received-notes" element={<GoodsReceivedNotes />} />
        <Route path="/goods-received-notes/new" element={<GoodsReceivedNoteEditor />} />
        <Route path="/goods-received-notes/:id" element={<GoodsReceivedNoteDetail />} />
        <Route path="/purchase-orders/new" element={<PurchaseOrderEditor />} />
        <Route path="/purchase-orders/:id" element={<PurchaseOrderDetail />} />
        <Route path="/sales-orders/new" element={<SalesOrderList />} />
        <Route path="/sales-orders/:id" element={<SalesOrderDetail />} />
        <Route path="/job-cards" element={<JobCardList />} />
        <Route path="/job-cards/:id" element={<JobCardDetail />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/raw-materials" element={<RawMaterialPage />} />
        <Route path="/machine-production" element={<MachineProduction />} />
        <Route path="/machines" element={<Machines />} />
        <Route path="/procurement" element={<ProcurementPlanner />} />
        <Route path="/spares" element={<ItemRegisterPage key="spares" kind="spares" />} />
        <Route path="/consumables" element={<ConsumablesPage />} />
        <Route path="/recycling" element={<RecyclingPage />} />
        <Route path="/costing" element={<CostingPage />} />
        <Route path="/masters" element={<MastersPage />} />
        <Route path="/activity-history" element={<ActivityHistory />} />
        <Route path="/track-trace" element={<TrackTrace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const { pathname } = useLocation();
  // Exact namespace boundary: preview never mounts live authentication or stores.
  if (pathname === '/finance/preview' || pathname.startsWith('/finance/preview/')) {
    if (import.meta.env.DEV && import.meta.env.VITE_FINANCE_UI_PREVIEW === 'true' && FinancePreviewRoutes) {
      return <Suspense fallback={<p role="status" className="p-8">Loading Finance preview…</p>}><FinancePreviewRoutes /></Suspense>;
    }
    return <main className="p-8"><h1 className="text-xl font-semibold">Finance preview unavailable</h1><p className="mt-3">This demonstration is available only in an explicitly enabled local development session.</p><a className="mt-4 inline-block underline" href="/login">Return to Navapack login</a></main>;
  }
  return (
    <AuthProvider>
      <FinanceAccessProvider>
      <SharedEntriesProvider>
      <SalesOrdersProvider><ModelsProvider><CommercialProvider><QualityProvider><InventoryProvider><CostingProvider><QuotationsProvider><JobCardsProvider><InvoicesProvider><AppRoutes /></InvoicesProvider></JobCardsProvider></QuotationsProvider></CostingProvider></InventoryProvider></QualityProvider></CommercialProvider></ModelsProvider></SalesOrdersProvider>
      </SharedEntriesProvider>
      </FinanceAccessProvider>
    </AuthProvider>
  );
}
