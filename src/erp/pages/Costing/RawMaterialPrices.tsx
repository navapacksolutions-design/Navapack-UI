import { useState, type FormEvent } from 'react';
import { Card } from '@erp/components/ui/Card';
import { useSharedEntry, useSharedEntryAccess, useConfirmSharedSave } from '@erp/context/SharedEntriesContext';

type RMPrice = { id: string; label: string; bagPrice: number; bagWeight?: number };
const amount = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inputClass = 'mt-1 block w-full rounded-card border border-gray-200 px-3 py-2 text-sm';

export function RawMaterialPrices() {
  const [rows, setRows] = useSharedEntry<RMPrice[]>('rm-prices', []);
  const access = useSharedEntryAccess('rm-prices');
  const [settings, setSettings] = useSharedEntry<{ bagWeight?: number }>('rm-price-settings', {});
  const settingsAccess = useSharedEntryAccess('rm-price-settings');
  const bagWeight = settings.bagWeight;
  const confirmSave = useConfirmSharedSave();
  const [editing, setEditing] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [price, setPrice] = useState('');
  const [weight, setWeight] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  function reset() { setEditing(null); setLabel(''); setPrice(''); }
  async function saveWeight(event: FormEvent) {
    event.preventDefault();
    const value = Number(weight);
    if (!weight.trim() || !Number.isFinite(value) || value <= 0) { setError('Enter a bag weight greater than zero.'); return; }
    setSaving(true); setError('');
    try { setSettings({ bagWeight: value }); await confirmSave(); setWeight(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save bag weight.'); }
    finally { setSaving(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const bagPrice = Number(price);
    if (!label.trim() || !price.trim() || !Number.isFinite(bagPrice) || bagPrice < 0 || !bagWeight || !Number.isFinite(bagWeight) || bagWeight <= 0 || !Number.isFinite(bagPrice / bagWeight)) {
      setError('Save a bag weight, then enter a material label and a nonnegative bag price.'); return;
    }
    setSaving(true); setError('');
    try {
      const row = { id: editing ?? crypto.randomUUID(), label: label.trim(), bagPrice };
      setRows(current => editing ? current.map(item => item.id === editing ? row : item) : [...current, row]);
      await confirmSave(); reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save RM price.'); }
    finally { setSaving(false); }
  }
  return <section className="mt-4 space-y-4" aria-label="Local Purchases">
    <h3 className="text-lg font-semibold text-navy">Local Purchases</h3>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <Card>
      <h4 className="text-lg font-semibold text-navy">Bag weight setting</h4>
      <p className="mt-1 text-sm text-gray-500">Set once and reuse for every RM price. Changing this setting recalculates all per-kg prices.</p>
      <p className="mt-2 text-sm font-medium" role="status">{bagWeight ? `Current bag weight: ${bagWeight} kg` : 'No bag weight saved yet.'}</p>
      <form onSubmit={saveWeight} className="mt-3">
        <fieldset disabled={!settingsAccess.writable || saving} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Bag weight (kg)<input required type="number" min="0" step="any" value={weight} onChange={e => setWeight(e.target.value)} className={inputClass} /></label>
          <button type="submit" className="rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60">{saving ? 'Saving�' : 'Save bag weight'}</button>
        </fieldset>
      </form>
    </Card>
    <Card>
      <h4 className="text-lg font-semibold text-navy">Material prices</h4>
      <p className="mt-1 text-sm text-gray-500">Per Kg = Price per Bag with VAT ÷ Bag weight (kg). Per Kg Without VAT = Per Kg ÷ 1.18. Prices are in the company currency.</p>
      {access.loaded && !access.writable && <p className="mt-2 text-sm text-gray-500">Admin and Accounts can maintain RM prices.</p>}
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={!access.writable || saving || !bagWeight} className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          <label className="text-sm">Row Labels<input required value={label} onChange={e => setLabel(e.target.value)} className={inputClass} /></label>
          <label className="text-sm">Price per Bag with VAT<input required type="number" min="0" step="any" value={price} onChange={e => setPrice(e.target.value)} className={inputClass} /></label>
          <button type="submit" className="rounded-card bg-navy px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? 'Saving…' : editing ? 'Update RM price' : 'Add RM price'}</button>
        </fieldset>
        {editing && <button type="button" onClick={reset} disabled={saving} className="mt-3 text-sm text-blue">Cancel edit</button>}
      </form>
    </Card>
    <Card className="overflow-hidden p-0"><div className="overflow-x-auto">
      <table className="w-full min-w-[780px] text-left text-sm">
        <thead className="bg-navy text-xs text-white"><tr>{['Row Labels', 'Price per Bag with VAT', 'Per Kg', 'Per Kg Without VAT', 'Actions'].map(title => <th key={title} className="px-4 py-3 font-medium">{title}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-100">{rows.map(row => <tr key={row.id}>
          <td className="px-4 py-3 font-medium text-navy">{row.label}</td>
          <td className="px-4 py-3 tabular-nums">{amount(row.bagPrice)}</td>
          <td className="px-4 py-3 tabular-nums">{bagWeight ? amount(row.bagPrice / bagWeight) : '�'}</td>
          <td className="px-4 py-3 tabular-nums">{bagWeight ? amount(row.bagPrice / bagWeight / 1.18) : '�'}</td>
          <td className="px-4 py-3"><button type="button" disabled={!access.writable || saving} className="text-blue disabled:opacity-50" onClick={() => { setEditing(row.id); setLabel(row.label); setPrice(String(row.bagPrice)); setError(''); }}>Edit</button></td>
        </tr>)}{!rows.length && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">{access.loaded ? 'No RM prices added yet.' : 'Loading RM prices…'}</td></tr>}</tbody>
      </table>
    </div></Card>
  </section>;
}
