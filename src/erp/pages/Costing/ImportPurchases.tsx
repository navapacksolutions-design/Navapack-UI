import { useState, type FormEvent } from 'react';
import { Card } from '@erp/components/ui/Card';
import { useSharedEntry, useSharedEntryAccess, useConfirmSharedSave } from '@erp/context/SharedEntriesContext';
import { calculateImportPrice, type ImportPrice, type ImportSettings } from '@erp/lib/importCosting';

const defaults: ImportSettings = { exchangeRate: 4600, bagWeight: 25, iflPercent: 2.5, exciseUsdPerMT: 70, transportUsd: 3900, transportWeightKg: 25500, offloadingUgxPerBag: 200, bagPriceBasis: 'landed' };
const fields = [
  ['exchangeRate', 'Ex. Rate (UGX per USD)'], ['bagWeight', 'Bag weight (kg)'], ['iflPercent', 'IFL (%)'],
  ['exciseUsdPerMT', 'Excise duty (USD/MT)'], ['transportUsd', 'Transport / haulage & clearing (USD)'],
  ['transportWeightKg', 'Transport allocation weight (kg)'], ['offloadingUgxPerBag', 'Offloading (UGX/bag)'],
] as const;
const inputClass = 'mt-1 block w-full rounded-card border border-gray-200 px-3 py-2 text-sm';
const format = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ImportPurchases() {
  const [settings, setSettings] = useSharedEntry<ImportSettings | null>('import-price-settings', null);
  const [rows, setRows] = useSharedEntry<ImportPrice[]>('import-prices', []);
  const settingsAccess = useSharedEntryAccess('import-price-settings');
  const access = useSharedEntryAccess('import-prices');
  const confirmSave = useConfirmSharedSave();
  const [draft, setDraft] = useState<ImportSettings | null>(null);
  const [editingSettings, setEditingSettings] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const values = draft ?? settings ?? defaults;
  function reset() { setEditing(null); setDescription(''); setQuantity(''); setPrice(''); }
  async function saveSettings(event: FormEvent) {
    event.preventDefault(); setError('');
    try {
      calculateImportPrice({ id: 'validation', description: '', quantityMT: 1, usdPerMT: 1 }, values);
      rows.forEach(row => calculateImportPrice(row, values));
      setSaving(true); setSettings(values); await confirmSave(); setEditingSettings(false); setDraft(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save import settings.'); }
    finally { setSaving(false); }
  }
  async function saveRow(event: FormEvent) {
    event.preventDefault(); setError('');
    try {
      if (!settings) throw new Error('Save import settings first.');
      if (!description.trim() || !quantity.trim() || !price.trim()) throw new Error('Complete all item fields.');
      const row = { id: editing ?? crypto.randomUUID(), description: description.trim(), quantityMT: Number(quantity), usdPerMT: Number(price) };
      calculateImportPrice(row, settings);
      setSaving(true); setRows(current => editing ? current.map(item => item.id === editing ? row : item) : [...current, row]);
      await confirmSave(); reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save import price.'); }
    finally { setSaving(false); }
  }
  return <section className="mt-8 space-y-4" aria-label="Import Purchases">
    <h3 className="text-lg font-semibold text-navy">Import Purchases</h3>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <Card>
      <h4 className="text-lg font-semibold text-navy">Import settings</h4>
      <p className="mt-1 text-sm text-gray-500">Saved settings apply to every import item. Transport is allocated over its own shipment weight. All charges below are UGX/kg; NET VAT includes CFR and charges, with no further VAT division.</p>
      {settings && !editingSettings ? <div className="mt-3">
        <dl className="grid gap-3 sm:grid-cols-3">{fields.map(([key, label]) => <div key={key}><dt className="text-sm text-gray-500">{label}</dt><dd>{format(settings[key])}</dd></div>)}</dl>
        <p className="mt-3 text-sm">Price per bag basis: {settings.bagPriceBasis === 'landed' ? 'Final landed cost' : 'Original CFR price'}</p>
        <button type="button" disabled={!settingsAccess.writable || saving} className="mt-3 text-sm text-blue disabled:opacity-50" onClick={() => { setDraft(settings); setEditingSettings(true); }}>Edit settings</button>
      </div> : <form onSubmit={saveSettings} className="mt-3">
        <p className="mb-3 text-sm text-gray-500">Initial values are from your sample. Review and save to apply them.</p>
        <fieldset disabled={!settingsAccess.writable || saving} className="grid gap-4 sm:grid-cols-3">
          {fields.map(([key, label]) => <label key={key} className="text-sm">{label}<input type="number" required min="0" step="any" value={Number.isNaN(values[key]) ? '' : values[key]} onChange={e => setDraft({ ...values, [key]: e.target.value === '' ? NaN : Number(e.target.value) })} className={inputClass} /></label>)}
          <label className="text-sm">Price per bag basis<select className={inputClass} value={values.bagPriceBasis} onChange={e => setDraft({ ...values, bagPriceBasis: e.target.value as ImportSettings['bagPriceBasis'] })}><option value="landed">Final landed cost</option><option value="cfr">Original CFR price</option></select></label>
          <button className="self-end rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60" type="submit">{saving ? 'Saving...' : 'Save import settings'}</button>
        </fieldset>
        {settings && <button type="button" disabled={saving} className="mt-3 text-sm text-blue" onClick={() => { setEditingSettings(false); setDraft(null); }}>Cancel</button>}
      </form>}
    </Card>
    <Card>
      <h4 className="text-lg font-semibold text-navy">Import RM prices</h4>
      <form onSubmit={saveRow} className="mt-3"><fieldset disabled={!access.writable || !settings || saving} className="grid items-end gap-4 sm:grid-cols-4">
        <label className="text-sm">Item Description<input required className={inputClass} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label className="text-sm">Qty In MT<input required type="number" min="0" step="any" className={inputClass} value={quantity} onChange={e => setQuantity(e.target.value)} /></label>
        <label className="text-sm">Price in USD/MT<input required type="number" min="0" step="any" className={inputClass} value={price} onChange={e => setPrice(e.target.value)} /></label>
        <button type="submit" className="rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60">{saving ? 'Saving...' : editing ? 'Update import price' : 'Add import price'}</button>
      </fieldset>{editing && <button type="button" disabled={saving} onClick={reset} className="mt-3 text-sm text-blue">Cancel edit</button>}</form>
    </Card>
    <Card className="overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full min-w-[2100px] text-left text-sm">
      <thead className="bg-navy text-xs text-white"><tr>{['Item Description', 'Qty In MT', 'Price in USD/MT', 'CFR Price UGX/MT', 'CFR Price UGX/kg', 'IFL (UGX/kg)', 'Excise Duty (UGX/kg)', 'Transport / Haulage & clearing (UGX/kg)', 'Offloading (UGX/kg)', 'Added Charges (UGX/kg)', 'Total Landing Cost/MT (UGX)', 'Price/Bag in USD', 'Price/Bag in UGX', 'Price/Kg - NET VAT (UGX)', 'Actions'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-100">{rows.map(row => {
        let result: ReturnType<typeof calculateImportPrice> | null = null;
        try { if (settings) result = calculateImportPrice(row, settings); } catch { /* Invalid settings must not display misleading prices. */ }
        return <tr key={row.id}><td className="px-4 py-3 font-medium text-navy">{row.description}</td>{[row.quantityMT, row.usdPerMT, result?.cfrUgxMT, result?.cfrUgxKg, result?.ifl, result?.excise, result?.transport, result?.offloading, result?.chargesKg, result?.landedMT, result?.bagUsd, result?.bagUgx, result?.netVatKg].map((value, index) => <td key={index} className="px-4 py-3 tabular-nums">{value === undefined ? '-' : format(value)}</td>)}<td className="px-4 py-3"><button type="button" disabled={!access.writable || saving} className="text-blue disabled:opacity-50" onClick={() => { setEditing(row.id); setDescription(row.description); setQuantity(String(row.quantityMT)); setPrice(String(row.usdPerMT)); setError(''); }}>Edit</button></td></tr>;
      })}{!rows.length && <tr><td colSpan={15} className="px-4 py-6 text-center text-gray-500">{access.loaded ? 'No import prices added yet.' : 'Loading import prices...'}</td></tr>}</tbody>
    </table></div></Card>
    <details className="text-sm text-gray-600"><summary>Calculation formulas</summary><ul className="mt-2 list-disc space-y-1 pl-5">
      <li>CFR UGX/MT = USD/MT x Ex. Rate; CFR UGX/kg = CFR UGX/MT / 1,000.</li>
      <li>IFL/kg = CFR UGX/kg x IFL% / 100; Excise/kg = Excise USD/MT x Ex. Rate / 1,000.</li>
      <li>Transport/kg = Transport USD x Ex. Rate / Transport allocation weight (kg).</li>
      <li>Offloading/kg = (Qty MT x 1,000 / Bag weight x Offloading UGX/bag) / (Qty MT x 1,000).</li>
      <li>Added charges/kg = IFL + Excise + Transport + Offloading.</li>
      <li>NET VAT/kg = CFR UGX/kg + Added charges/kg; Total Landing Cost/MT = NET VAT/kg x 1,000.</li>
      <li>Bag UGX = selected per-kg cost x Bag weight; Bag USD = Bag UGX / Ex. Rate.</li>
    </ul></details>
  </section>;
}
