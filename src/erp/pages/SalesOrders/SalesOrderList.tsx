import { SalesOrderApprovalButton } from './SalesOrderApprovalButton';
import { useAuth } from '@erp/context/AuthContext';
import { NewSalesOrderModal } from './NewSalesOrderModal';
import { useInventory } from '@erp/context/InventoryContext';
import { useJobCards } from '@erp/context/JobCardsContext';
import { orderFulfillmentStatus } from '@erp/lib/fulfillment';
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, Download, FileText, Plus, Search, X } from "lucide-react";
import { useSalesOrders } from '@erp/context/SalesOrdersContext';

import { useLocation, useNavigate } from 'react-router-dom';

import { Card } from "@erp/components/ui/Card";
import { StatusBadge } from "@erp/components/ui/StatusBadge";
import type { SalesOrder } from "@erp/types";

const PAGE_SIZE = 8;
const formatMoney = (value: number) => value.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type SortKey = "newest" | "oldest" | "customer" | "jobcards";

const SORT_LABELS: Record<SortKey, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  customer: "Customer (A–Z)",
  jobcards: "Most job cards",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const toTime = (d: string) => {
  const t = Date.parse(d);
  return Number.isNaN(t) ? 0 : t;
};

const formatDate = (d: string) => {
  const t = Date.parse(d);
  return Number.isNaN(t)
    ? d
    : new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const isThisMonth = (d: string) => {
  const t = new Date(d);
  const now = new Date();
  return !Number.isNaN(t.getTime()) && t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear();
};

function downloadCsv(rows: SalesOrder[]) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ["Order number", "Quotation", "Currency", "Customer Name", "Order Date", "Marketing Person Name", "Customer Type", "Requisition Order", "Item", "Quantity", "Unit", "Per Unit Price", "Total Price", "Order Total", "Status", "Job cards"];
  const lines = rows.flatMap((o) => (o.items?.length ? o.items : [undefined]).map((item) => [
    o.orderNumber, o.quotationNumber ?? "", o.currency ?? "", o.customerName, o.date, o.marketingPersonName ?? "", o.customerType ?? "", o.requisitionOrder ?? "",
    item?.itemName ?? "", item?.quantity ?? "", item?.unit ?? "", item?.unitPrice ?? "", item?.totalPrice ?? "",
    o.orderTotal ?? "", o.status, o.jobCardIds.length,
  ].map(escape).join(",")));
  const blob = new Blob([[header.map(escape).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sales-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function Stat({ label, value, hint, alert = false }: { label: string; value: number; hint: string; alert?: boolean }) {
  return (
    <Card>
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tracking-tight ${alert && value > 0 ? "text-amber-600" : "text-navy"}`}>{value}</p>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </Card>
  );
}

// The Job Card is reachable straight from the Sales Order. With none allocated yet, offer to allocate one.
function JobCardLinks({ order }: { order: SalesOrder }) {
  if (order.jobCardIds.length === 0) {
    return (
      <Link
        to={`/sales-orders/${order.id}`}
        className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy"
      >
        <Plus size={12} /> View fulfillment
      </Link>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5 max-w-full">
      {order.jobCardIds.map((id, i) => (
        <Link
          key={id}
          to={`/job-cards/${id}`}
          className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-navy hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy"
        >
          <FileText size={12} />
          Job card{order.jobCardIds.length > 1 ? ` ${i + 1}` : ""}
        </Link>
      ))}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-gray-100" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-6 px-4 py-4">
          <div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
          <div className="h-4 w-48 animate-pulse rounded bg-gray-100" />
          <div className="ml-auto h-6 w-20 animate-pulse rounded-full bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function SalesOrderList() {
  const { user } = useAuth();
  const [createdMessage, setCreatedMessage] = useState('');
  const { orders: sourceOrders, loading, loadError, reloadOrders } = useSalesOrders();
  const { ledger } = useInventory();
  const { cards, load } = useJobCards();
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void reloadOrders(); };
    void reloadOrders(); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [reloadOrders]);
  const orders = useMemo(() => sourceOrders.map(order => ({ ...order, status: orderFulfillmentStatus(order, ledger, cards) })), [sourceOrders, ledger, cards]);
  const location = useLocation();
  const navigate = useNavigate();
  const canCreateOrder = ['admin', 'receptionist'].includes(user?.role ?? '');
  const canApproveOrder = ['admin', 'project_manager', 'production_manager'].includes(user?.role ?? '');
  const pendingOrders = orders.filter(order => !order.salesOrderApproval && order.status === 'Draft');
  const newOrderOpen = location.pathname === '/sales-orders/new' && canCreateOrder;
  const [expanded, setExpanded] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [query, statusFilter, sort]);

  // Status filters are built from the data, so new statuses appear without code changes.
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((o) => counts.set(o.status, (counts.get(o.status) ?? 0) + 1));
    return [...counts.entries()];
  }, [orders]);

  const stats = useMemo(
    () => ({
      total: orders.length,
      awaitingJobCard: orders.filter((o) => o.items?.some(i => i.fulfillmentSource === 'manufacturing') && o.jobCardIds.length === 0).length,
      withJobCards: orders.filter((o) => o.jobCardIds.length > 0).length,
      thisMonth: orders.filter((o) => isThisMonth(o.date)).length,
    }),
    [orders],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = orders.filter(
      (o) =>
        (statusFilter === "all" || o.status === statusFilter) &&
        (!q || o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.marketingPersonName?.toLowerCase().includes(q) || o.quotationNumber?.toLowerCase().includes(q)),
    );
    return rows.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return toTime(a.date) - toTime(b.date);
        case "customer":
          return a.customerName.localeCompare(b.customerName);
        case "jobcards":
          return b.jobCardIds.length - a.jobCardIds.length;
        default:
          return toTime(b.date) - toTime(a.date);
      }
    });
  }, [orders, query, statusFilter, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const filtersActive = query !== "" || statusFilter !== "all";

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
  };

  return (
    <div className="space-y-6">
      {newOrderOpen && <NewSalesOrderModal onClose={() => navigate('/sales-orders')} onCreated={number => setCreatedMessage(`Sales Order ${number} created. It is ready for manager approval.`)} />}
      {createdMessage && <p role="status" className="rounded-card bg-emerald-50 p-3 text-sm text-emerald-800">{createdMessage}</p>}
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Sales Orders</h1>
          <p className="mt-1 text-sm text-gray-500">Create a Sales Order directly or start from an approved quotation. Open an order to manage fulfillment.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap max-w-full">
          {canCreateOrder && <button type="button" onClick={() => navigate('/sales-orders/new')} className="flex items-center gap-2 rounded-card bg-navy px-4 py-2 text-sm font-medium text-white hover:opacity-90"><Plus size={16}/> Add Sales Order</button>}
          <button
            type="button"
            onClick={() => downloadCsv(filtered)}
            disabled={filtered.length === 0}
            className="flex items-center gap-2 rounded-card border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} /> Export CSV
          </button>
          <button
            type="button" onClick={() => navigate('/quotations')}
            className="flex items-center gap-2 rounded-card bg-navy px-4 py-2 text-sm font-medium text-white hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2"
          >
            <Plus size={16} /> Start with quotation
          </button>
        </div>
      </header>

      <div className="flex items-center gap-3"><button disabled={loading} className="text-sm text-navy underline disabled:opacity-50" onClick={() => void reloadOrders()}>Reload Sales Orders</button><p className="text-xs text-gray-500">Sales Orders are loaded from the API.</p></div>
      {loadError && <p role="alert" className="rounded-card bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
      <details className="rounded-card border border-gray-200 bg-white px-4 py-3 text-sm"><summary className="cursor-pointer font-medium text-navy">How quotation approval works</summary><p className="mt-2 text-gray-600">When a Project Manager or Production Manager approves a quotation, its Sales Order is created with the approved prices, VAT, LED and terms. Stock items go to fulfillment; customized items use the linked manufacturing Job Card.</p></details>
      {/* Summary */}
      <section aria-label="Order summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total orders" value={stats.total} hint="All time" />
        <Stat label="Awaiting job card" value={stats.awaitingJobCard} hint="Need a job card allocated" alert />
        <Stat label="With job cards" value={stats.withJobCards} hint="Moving through production" />
        <Stat label="Created this month" value={stats.thisMonth} hint="New orders" />
      </section>

      {canApproveOrder && <section className="space-y-3 rounded-card border border-amber-200 bg-amber-50/50 p-5" aria-label="Sales Order approval queue"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-navy">Sales Order approvals <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">{pendingOrders.length} pending</span></h2><p className="mt-1 text-sm text-gray-600">Review direct orders here before approving them for fulfillment.</p></div><button disabled={loading} onClick={() => void reloadOrders()} className="rounded-card border bg-white px-3 py-2 text-sm">Refresh approvals</button></div>{pendingOrders.map(order => <div key={order.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4"><div><p className="font-semibold text-navy">{order.orderNumber} · {order.customerName}</p><p className="mt-1 text-sm text-gray-500">{formatDate(order.date)} · {order.items?.length ?? 0} items · {order.currency} {order.orderTotal === undefined ? '—' : formatMoney(order.orderTotal)}</p></div><div className="flex flex-wrap items-center gap-2"><Link to={`/sales-orders/${order.id}`} className="rounded-card border px-3 py-2 text-sm text-navy">Review order</Link><SalesOrderApprovalButton order={order}/></div></div>)}{!loading && !pendingOrders.length && <p className="text-sm text-gray-500">No Sales Orders are waiting for approval.</p>}</section>}
      {/* Toolbar */}
      <section aria-label="Filters" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="so-search" className="sr-only">
              Search orders
            </label>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              id="so-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search orders, quotations, customers or sales representatives"
              className="w-full rounded-card border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="so-sort" className="text-sm text-gray-500">
              Sort by
            </label>
            <select
              id="so-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-card border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <option key={k} value={k}>
                  {SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {[["all", "All", orders.length] as const, ...statusCounts.map(([s, n]) => [s, s, n] as const)].map(([value, label, count]) => {
            const active = statusFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(value)}
                className={`rounded-full px-3 py-1 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-navy ${
                  active ? "bg-navy text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {label === 'Draft' ? 'Pending Approval' : label} <span className={active ? "text-white/70" : "text-gray-400"}>{count}</span>
              </button>
            );
          })}
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-1 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy"
            >
              <X size={14} /> Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Table */}
      <section aria-label="Sales orders" className="overflow-hidden rounded-card border border-gray-200 bg-white">
        {loading ? (
          <TableSkeleton />
        ) : loadError ? (<div className="p-6 text-sm text-red-700">Unable to load Sales Orders. Use Reload Sales Orders to retry.</div>) : orders.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium text-navy">No sales orders yet</p>
            <p className="mt-1 text-sm text-gray-500">Add a Sales Order directly, or approve a submitted quotation to create one automatically.</p>
            <button type="button" onClick={() => navigate('/quotations')} className="mt-4 inline-flex items-center gap-2 rounded-card bg-navy px-4 py-2 text-sm font-medium text-white hover:opacity-90">
              <Plus size={16} /> Start with quotation
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium text-navy">No orders match your filters</p>
            <p className="mt-1 text-sm text-gray-500">Try a different search or status.</p>
            <button type="button" onClick={clearFilters} className="mt-4 rounded-card border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <caption className="sr-only">Sales Orders with source quotations, approved amounts and fulfillment status</caption>
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>{['Order / date', 'Customer', 'Source quotation', 'Items', 'Order total', 'Fulfillment', 'Status', ''].map((label, i) => <th key={i} scope="col" className={`px-5 py-4 font-semibold ${label === 'Order total' ? 'text-right' : ''}`}>{label || <span className="sr-only">Open order</span>}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visible.map(order => <Fragment key={order.id}>
                  <tr className={`transition-colors hover:bg-emerald-50/40 ${expanded === order.id ? 'bg-emerald-50/40' : ''}`}>
                    <td className="px-5 py-5 align-top"><Link to={`/sales-orders/${order.id}`} className="whitespace-nowrap font-semibold text-navy hover:underline">{order.orderNumber}</Link><p className="mt-1 text-xs text-gray-500">{formatDate(order.date)}</p></td>
                    <td className="max-w-[220px] px-5 py-5 align-top"><p className="font-medium text-gray-900">{order.customerName}</p><p className="mt-1 text-xs text-gray-500">{[order.customerType, order.marketingPersonName].filter(Boolean).join(' · ') || '—'}</p>{order.requisitionOrder && <p className="mt-1 text-xs text-gray-500">PO: {order.requisitionOrder}</p>}</td>
                    <td className="px-5 py-5 align-top">{order.quotationNumber ? <><p className="font-medium text-navy">{order.quotationNumber}</p><p className="mt-1 text-xs text-gray-500">Revision {order.quotationRevision ?? 1}{order.salesOrderApproval ? ' · Approved' : ''}</p></> : <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">Direct order</span>}</td>
                    <td className="px-5 py-5 align-top"><button type="button" aria-expanded={expanded === order.id} aria-controls={`order-items-${order.id}`} onClick={() => setExpanded(expanded === order.id ? null : order.id)} className="inline-flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5 font-medium text-navy hover:border-emerald-500">{order.items?.length ?? 0} item{order.items?.length === 1 ? '' : 's'}<ChevronDown size={14} className={expanded === order.id ? 'rotate-180' : ''}/></button><p className="mt-2 max-w-[220px] truncate text-xs text-gray-500" title={order.items?.[0]?.itemName}>{order.items?.[0]?.itemName ?? 'No item details'}</p></td>
                    <td className="whitespace-nowrap px-5 py-5 text-right align-top"><p className="font-semibold tabular-nums text-navy">{order.orderTotal === undefined ? '—' : formatMoney(order.orderTotal)}</p><p className="mt-1 text-xs text-gray-500">{order.currency || 'Currency not set'}</p></td>
                    <td className="px-5 py-5 align-top"><JobCardLinks order={order}/><p className="mt-2 text-xs text-gray-500">{order.items?.some(i => i.fulfillmentSource === 'manufacturing') ? 'Manufacturing' : 'Existing stock'}</p></td>
                    <td className="px-5 py-5 align-top"><StatusBadge status={order.status === 'Draft' && !order.salesOrderApproval ? 'Pending Approval' : order.status}/></td>
                    <td className="px-5 py-5 align-top"><Link to={`/sales-orders/${order.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-gray-200 px-3 py-1.5 font-medium text-navy hover:bg-gray-50" aria-label={`Open ${order.orderNumber}`}>View<ChevronRight size={14}/></Link></td>
                  </tr>
                  {expanded === order.id && <tr id={`order-items-${order.id}`}><td colSpan={8} className="bg-gray-50/70 px-5 py-4"><div className="overflow-hidden rounded-lg border border-gray-200 bg-white"><div className="flex flex-wrap justify-between gap-2 border-b bg-gray-50 px-4 py-3"><h3 className="font-semibold text-navy">Items · {order.orderNumber}</h3><p className="text-xs text-gray-500">Prices {order.commercialPricing?.taxMode === 'inclusive' ? 'include VAT' : 'exclude VAT'} · VAT {order.taxRate ?? 0}%</p></div><table className="w-full text-sm"><thead className="text-xs text-gray-500"><tr>{['Product / specifications', 'Quantity', 'Rate', 'Line amount'].map(label => <th key={label} className={`px-4 py-3 ${label === 'Product / specifications' ? 'text-left' : 'text-right'}`}>{label}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{order.items?.map(item => <tr key={item.id}><td className="max-w-md px-4 py-3"><p className="font-medium text-gray-800">{item.itemName}</p>{item.specifications && <p className="mt-1 whitespace-pre-wrap text-xs text-gray-500">{item.specifications}</p>}</td><td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{item.quantity.toLocaleString('en')} {item.unit}</td><td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatMoney(item.unitPrice)}</td><td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums">{formatMoney(item.totalPrice)}</td></tr>)}</tbody></table><p className="border-t px-4 py-3 text-xs text-gray-500">Amounts in {order.currency || 'the order currency'}. The order total includes the approved VAT, LED and discounts.</p></div></td></tr>}
                </Fragment>)}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && filtered.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-sm text-gray-500">
            <p aria-live="polite">
              Showing {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1 flex-wrap max-w-full">
              <button data-button-icon
                type="button"
                onClick={() => setPage(safePage - 1)}
                disabled={safePage === 1}
                aria-label="Previous page"
                className="rounded-md p-1.5 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="px-2 tabular-nums">
                {safePage} / {pageCount}
              </span>
              <button data-button-icon
                type="button"
                onClick={() => setPage(safePage + 1)}
                disabled={safePage === pageCount}
                aria-label="Next page"
                className="rounded-md p-1.5 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
