import { useState, type FormEvent } from 'react';
import { Card } from '@erp/components/ui/Card';
import { useSharedEntry, useSharedEntryAccess, useConfirmSharedSave } from '@erp/context/SharedEntriesContext';

type MixingLine = { id: string; item: string; kg: number; actualKg: number | null };
type ProductMix = { id: string; product: string; colour: string; lines: MixingLine[] };
type DraftLine = { id: string; item: string; kg: string; actualKg: string };
const emptyLine = (): DraftLine => ({ id: crypto.randomUUID(), item: '', kg: '', actualKg: '' });
const format = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inputClass = 'mt-1 block w-full rounded-card border border-gray-200 px-3 py-2 text-sm';
const total = (lines: { kg: number; actualKg: number | null }[]) => ({ kg: lines.reduce((sum, line) => sum + line.kg, 0), actualKg: lines.some(line => line.actualKg !== null) ? lines.reduce((sum, line) => sum + (line.actualKg ?? 0), 0) : null });

export function Mixing() {
  const [mixes, setMixes] = useSharedEntry<ProductMix[]>('costing-mixing', []);
  const [localMaterials] = useSharedEntry<{ id: string; label: string }[]>('rm-prices', []);
  const [importMaterials] = useSharedEntry<{ id: string; description: string }[]>('import-prices', []);
  const access = useSharedEntryAccess('costing-mixing');
  const confirmSave = useConfirmSharedSave();
  const [editing, setEditing] = useState<string | null>(null);
  const [product, setProduct] = useState('');
  const [colour, setColour] = useState('');
  const [lines, setLines] = useState<DraftLine[]>(() => [emptyLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  function reset() { setEditing(null); setProduct(''); setColour(''); setLines([emptyLine()]); }
  function update(id: string, field: 'item' | 'kg' | 'actualKg', value: string) { setLines(current => current.map(line => line.id === id ? { ...line, [field]: value } : line)); }
  async function save(event: FormEvent) {
    event.preventDefault(); setError('');
    const parsed = lines.map(line => ({ id: line.id, item: line.item.trim(), kg: Number(line.kg), actualKg: line.actualKg.trim() ? Number(line.actualKg) : null }));
    if (!product.trim() || !parsed.length || parsed.some((line, index) => !line.item || !lines[index].kg.trim() || !Number.isFinite(line.kg) || line.kg < 0 || (line.actualKg !== null && (!Number.isFinite(line.actualKg) || line.actualKg < 0)))) { setError('Enter a product and at least one material with nonnegative kg values.'); return; }
    const totals = total(parsed);
    if (!Number.isFinite(totals.kg) || (totals.actualKg !== null && !Number.isFinite(totals.actualKg))) { setError('The total exceeds the calculation limit.'); return; }
    setSaving(true);
    try {
      const mix = { id: editing ?? crypto.randomUUID(), product: product.trim(), colour: colour.trim(), lines: parsed };
      setMixes(current => editing ? current.map(item => item.id === editing ? mix : item) : [...current, mix]);
      await confirmSave(); reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save mixing.'); }
    finally { setSaving(false); }
  }
  const preview = total(lines.map(line => ({ kg: Number(line.kg) || 0, actualKg: line.actualKg.trim() ? Number(line.actualKg) || 0 : null })));
  const materialNames = [...new Set([...localMaterials.map(item => item.label), ...importMaterials.map(item => item.description)])];
  return <section className="mt-8 space-y-4" aria-label="Mixing">
    <h2 className="text-xl font-semibold text-navy">Mixing</h2>
    <p className="text-sm text-gray-500">Each product has its own material list and quantities. Enter Kgs and Actual Mixing separately; totals are calculated automatically.</p>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <Card><h3 className="text-lg font-semibold text-navy">{editing ? 'Edit product mixing' : 'Add product mixing'}</h3>
      {access.loaded && !access.writable && <p className="mt-2 text-sm text-gray-500">Admin and Accounts can maintain product mixing.</p>}
      <form onSubmit={save} className="mt-4"><fieldset disabled={!access.writable || saving} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Product name<input required className={inputClass} placeholder="e.g. Best_Carrier Bag" value={product} onChange={e => setProduct(e.target.value)} /></label><label className="text-sm">Colour<input className={inputClass} placeholder="e.g. Black" value={colour} onChange={e => setColour(e.target.value)} /></label></div>
        <datalist id="mixing-materials">{materialNames.map(name => <option key={name} value={name} />)}</datalist>
        <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-gray-100"><tr>{['Items', 'Kgs', 'Actual Mixing (kg)', 'Actions'].map(title => <th key={title} className="px-3 py-2 font-medium">{title}</th>)}</tr></thead><tbody>{lines.map((line, index) => <tr key={line.id}>
          <td className="p-2"><input required list="mixing-materials" aria-label={`Item ${index + 1}`} className={inputClass} value={line.item} onChange={e => update(line.id, 'item', e.target.value)} placeholder="Select or enter material" /></td>
          <td className="p-2"><input required type="number" min="0" step="any" aria-label={`Kgs ${index + 1}`} className={inputClass} value={line.kg} onChange={e => update(line.id, 'kg', e.target.value)} /></td>
          <td className="p-2"><input type="number" min="0" step="any" aria-label={`Actual Mixing kg ${index + 1}`} className={inputClass} value={line.actualKg} onChange={e => update(line.id, 'actualKg', e.target.value)} /></td>
          <td className="p-2"><button type="button" disabled={lines.length === 1} className="text-red-700 disabled:opacity-40" onClick={() => setLines(current => current.filter(item => item.id !== line.id))}>Remove</button></td>
        </tr>)}</tbody><tfoot className="bg-gray-100 font-semibold"><tr><td className="px-3 py-2">Total</td><td className="px-3 py-2">{format(preview.kg)}</td><td className="px-3 py-2">{preview.actualKg === null ? '-' : format(preview.actualKg)}</td><td /></tr></tfoot></table></div>
        <div className="flex gap-4"><button type="button" className="text-sm text-blue" onClick={() => setLines(current => [...current, emptyLine()])}>+ Add item</button><button type="submit" className="rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save product mixing'}</button></div>
      </fieldset>{editing && <button type="button" disabled={saving} className="mt-3 text-sm text-blue" onClick={reset}>Cancel edit</button>}</form>
    </Card>
    {mixes.map(mix => { const totals = total(mix.lines); return <Card key={mix.id}>
      <div className="flex items-start justify-between gap-4"><div><h3 className="text-lg font-semibold text-navy">{mix.product}</h3>{mix.colour && <p className="text-sm text-gray-500">{mix.colour}</p>}</div><button type="button" disabled={!access.writable || saving} className="text-sm text-blue disabled:opacity-50" onClick={() => { setEditing(mix.id); setProduct(mix.product); setColour(mix.colour); setLines(mix.lines.map(line => ({ ...line, kg: String(line.kg), actualKg: line.actualKg === null ? '' : String(line.actualKg) }))); setError(''); }}>Edit</button></div>
      <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[450px] text-left text-sm"><thead className="bg-gray-100"><tr><th className="px-3 py-2">Items</th><th className="px-3 py-2">Kgs</th><th className="px-3 py-2">Actual Mixing (kg)</th></tr></thead><tbody className="divide-y divide-gray-100">{mix.lines.map(line => <tr key={line.id}><td className="px-3 py-2">{line.item}</td><td className="px-3 py-2 tabular-nums">{format(line.kg)}</td><td className="px-3 py-2 tabular-nums">{line.actualKg === null ? '-' : format(line.actualKg)}</td></tr>)}</tbody><tfoot className="bg-gray-100 font-semibold"><tr><td className="px-3 py-2">Total</td><td className="px-3 py-2">{format(totals.kg)}</td><td className="px-3 py-2">{totals.actualKg === null ? '-' : format(totals.actualKg)}</td></tr></tfoot></table></div>
    </Card>; })}
    {!mixes.length && <p className="text-sm text-gray-500">{access.loaded ? 'No product mixes saved yet.' : 'Loading product mixing...'}</p>}
  </section>;
}
