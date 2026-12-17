import axios from 'axios';
import { useState } from 'react';
import { useAuth } from '@erp/context/AuthContext';
import { useQuotations } from '@erp/context/QuotationsContext';
import { useConfirmSharedSave } from '@erp/context/SharedEntriesContext';
import { ConfirmationDialog } from '@erp/components/ui/ConfirmationDialog';
import { QUOTATION_EDIT_ROLES, type Quotation } from '@erp/lib/quotations';
import { QUOTE_BUTTON } from './QuotationPrint';

export function QuotationDeleteButton({ quotation, onDeleted }: { quotation: Quotation; onDeleted?: () => void }) {
  const { user } = useAuth();
  const { remove } = useQuotations();
  const confirmSave = useConfirmSharedSave();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!user || !QUOTATION_EDIT_ROLES.includes(user.role) || quotation.createdById !== user.id || quotation.salesOrderId) return null;
  const close = () => { if (!busy) { setOpen(false); setError(''); } };
  const erase = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { await remove(quotation.id); await confirmSave(); setOpen(false); onDeleted?.(); }
    catch (cause) { setError(axios.isAxiosError(cause) ? cause.response?.data?.detail ?? 'Unable to delete quotation. Please retry.' : cause instanceof Error ? cause.message : 'Unable to delete quotation.'); }
    finally { setBusy(false); }
  };
  return <><button type="button" className={QUOTE_BUTTON} onClick={() => setOpen(true)}>Delete Quotation</button>{open && <ConfirmationDialog title="Delete quotation?" closeLabel="Cancel" onClose={close}><p>Delete {quotation.number}, revision {quotation.revision}, from the quotation list?</p><p>Its stored history is retained. Quotations linked to a Sales Order cannot be deleted.</p>{error && <p role="alert" className="text-red-700">{error}</p>}<button type="button" disabled={busy} onClick={() => void erase()} className="rounded-card bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'Deleting…' : 'Confirm Delete'}</button></ConfirmationDialog>}</>;
}
