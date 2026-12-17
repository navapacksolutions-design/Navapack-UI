import { useState } from 'react';
import { useAuth } from '@erp/context/AuthContext';
import { useSalesOrders } from '@erp/context/SalesOrdersContext';
import { useJobCards } from '@erp/context/JobCardsContext';
import { ConfirmationDialog } from '@erp/components/ui/ConfirmationDialog';
import type { SalesOrder } from '@erp/types';

export function SalesOrderApprovalButton({ order }: { order: SalesOrder }) {
  const { user } = useAuth();
  const { approveSalesOrder } = useSalesOrders();
  const { load } = useJobCards();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!user || !['admin', 'project_manager', 'production_manager'].includes(user.role) || order.salesOrderApproval || order.status !== 'Draft') return null;
  const approve = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { await approveSalesOrder(order.id); setOpen(false); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to approve this Sales Order.'); }
    finally { setBusy(false); }
  };
  return <><button type="button" className="rounded-card bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800" onClick={() => setOpen(true)}>Approve Sales Order</button>{open && <ConfirmationDialog title="Approve Sales Order?" closeLabel="Cancel" onClose={() => { if (!busy) { setOpen(false); setError(''); } }}><p className="font-semibold">{order.orderNumber} · {order.customerName}</p><p>{order.items?.length ?? 0} item(s) · {order.currency} {order.orderTotal?.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '—'}</p><p>Approval confirms this order for fulfillment and creates its manufacturing Job Card when required.</p>{error && <p role="alert" className="text-red-700">{error}</p>}<button type="button" disabled={busy} onClick={() => void approve()} className="rounded-card bg-green-700 px-4 py-2 font-medium text-white disabled:opacity-50">{busy ? 'Approving…' : 'Confirm Approval'}</button></ConfirmationDialog>}</>;
}
