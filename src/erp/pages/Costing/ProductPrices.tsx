import { productionLevels, levelCost, overheadAfterOH, type LevelRates } from '@erp/lib/productionLevels';
import { useState } from 'react';
import { Card } from '@erp/components/ui/Card';
import { useSharedEntry, useSharedEntryAccess, useConfirmSharedSave } from '@erp/context/SharedEntriesContext';
import { pricingMixWeights, calculateProductPrice, type ProductMix, type ProductPriceRecord } from '@erp/lib/productPricing';

type Draft = { lines: Record<string, { item: string; price: string; vat: string }>; batchKg: string; wastePercent: string; printingKg: string; overheadKg: string; ohDeduction: string; ledKg: string; salesVatPercent: string; margins: string };
const fields = [['batchKg', 'Batch weight / divisor (kg)'], ['wastePercent', 'Waste (%)'], ['printingKg', 'Printing (UGX/kg)'], ['overheadKg', 'Overheads (UGX/kg)'], ['ledKg', 'LED (UGX/kg)'], ['salesVatPercent', 'Selling VAT (%)']] as const;
const inputClass = 'mt-1 block w-full rounded-card border border-gray-200 px-3 py-2 text-sm';
const format = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function draftFrom(record?: ProductPriceRecord): Draft {
  return record ? { lines: Object.fromEntries(record.lines.map(line => [line.id, { item: line.item, price: String(line.priceKg), vat: String(line.vatKg) }])), batchKg: String(record.batchKg), wastePercent: String(record.wastePercent), printingKg: String(record.printingKg), overheadKg: String(record.overheadKg), ohDeduction: String(record.ohDeduction ?? 0), ledKg: String(record.ledKg), salesVatPercent: String(record.salesVatPercent), margins: record.margins.join(', ') }
    : { lines: {}, batchKg: '100', wastePercent: '12', printingKg: '', overheadKg: '', ohDeduction: '0', ledKg: '', salesVatPercent: '18', margins: '5, 7, 8, 10, 12, 15, 17, 20' };
}
export function ProductPrices() {
  const [mixes] = useSharedEntry<ProductMix[]>('costing-mixing', []);
  const [records, setRecords] = useSharedEntry<ProductPriceRecord[]>('product-prices', []);
  const [levelRates] = useSharedEntry<LevelRates | null>('production-level-rates', null);
  const access = useSharedEntryAccess('product-prices');
  const mixesAccess = useSharedEntryAccess('costing-mixing');
  const confirmSave = useConfirmSharedSave();
  const [selected, setSelected] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const mix = mixes.find(item => item.id === selected);
  const existing = records.find(item => item.mixId === selected);
  const enteredDraft = drafts[selected] ?? draftFrom(existing);
  const hasLevels = !!mix?.levelIds?.length;
  const levelTotal = hasLevels && levelRates ? levelCost(mix!.levelIds!, levelRates) : null;
  let netOverhead: number | null = null;
  let ohError = '';
  if (levelTotal !== null) {
    try {
      if (!enteredDraft.ohDeduction.trim()) throw new Error('Enter OH, or 0 if no deduction applies.');
      netOverhead = overheadAfterOH(levelTotal, Number(enteredDraft.ohDeduction));
    } catch (cause) { ohError = cause instanceof Error ? cause.message : 'Enter valid OH.'; }
  }
  const draft = { ...enteredDraft, overheadKg: netOverhead === null ? '' : String(netOverhead), printingKg: '0', batchKg: '100' };
  const editableFields = fields.filter(([key]) => key !== 'printingKg' && key !== 'overheadKg' && key !== 'batchKg');
  function update(next: Draft) { setDrafts(current => ({ ...current, [selected]: next })); setError(''); setSaved(false); }
  function lineDraft(id: string, item: string) { const value = draft.lines[id]; return value?.item === item ? value : { item, price: '', vat: '' }; }
  let weights: ReturnType<typeof pricingMixWeights> | null = null;
  let weightError = '';
  if (mix) {
    try { weights = pricingMixWeights(mix); }
    catch (cause) { weightError = cause instanceof Error ? cause.message : 'Complete Actual Mixing values.'; }
  }
  let result: ReturnType<typeof calculateProductPrice> | null = null;
  let record: ProductPriceRecord | null = null;
  let incomplete = '';
  if (mix) {
    try {
      if (ohError) throw new Error(ohError);
      if (weightError) throw new Error(weightError);
      if (!hasLevels) throw new Error('Select and save production levels for this product in Mixing to calculate overheads.');
      if (!levelRates) throw new Error('Save production level rates in Mixing to calculate overheads.');
      if (fields.some(([key]) => !draft[key].trim()) || !draft.margins.trim() || mix.lines.some(line => { const value = lineDraft(line.id, line.item); return !value.price.trim() || !value.vat.trim(); })) throw new Error('Enter all material prices and VAT amounts, printing, overheads and LED. Enter 0 for charges that do not apply.');
      const marginParts = draft.margins.split(',').map(value => value.trim());
      if (marginParts.some(value => !value)) throw new Error('Enter comma-separated margin percentages.');
      record = { id: existing?.id ?? selected, mixId: selected, lines: mix.lines.map(line => { const value = lineDraft(line.id, line.item); return { id: line.id, item: line.item, priceKg: Number(value.price), vatKg: Number(value.vat) }; }), batchKg: Number(draft.batchKg), wastePercent: Number(draft.wastePercent), printingKg: Number(draft.printingKg), overheadKg: Number(draft.overheadKg), ohDeduction: Number(draft.ohDeduction), ledKg: Number(draft.ledKg), salesVatPercent: Number(draft.salesVatPercent), margins: marginParts.map(Number) };
      result = calculateProductPrice(mix, record);
    } catch (cause) { record = null; incomplete = cause instanceof Error ? cause.message : 'Complete the costing inputs.'; }
  }
  async function save() {
    if (!record) return;
    const value = record; setSaving(true); setError(''); setSaved(false);
    try { setRecords(current => current.some(item => item.mixId === selected) ? current.map(item => item.mixId === selected ? value : item) : [...current, value]); await confirmSave(); setSaved(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save product prices.'); }
    finally { setSaving(false); }
  }
  return <section className="mt-6 space-y-4" aria-label="Product Prices">
    <h2 className="text-xl font-semibold text-navy">Product Prices</h2>
    <Card><label className="text-sm">Select product<select className={inputClass} disabled={saving} value={selected} onChange={e => { setSelected(e.target.value); setError(''); setSaved(false); }}><option value="">Select a saved product mix</option>{mixes.map(item => <option key={item.id} value={item.id}>{item.product}{item.colour ? ` - ${item.colour}` : ''}</option>)}</select></label>
      {!mixes.length && <p className="mt-2 text-sm text-gray-500">{mixesAccess.loaded ? 'Save a product in Mixing first.' : 'Loading product mixes...'}</p>}
    </Card>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {saved && <p role="status" className="text-sm text-green-700">Product pricing saved.</p>}
    {mix && <>
      <Card><h3 className="text-lg font-semibold text-navy">{mix.product}{mix.colour ? ` - ${mix.colour}` : ''}</h3>
        <p className="mt-1 text-sm text-gray-500">Pricing Kgs = each material Actual Mixing kg / total Actual Mixing kg x 100. Enter VAT as an amount in UGX/kg; enter 0 when no VAT is added. Price incl. VAT = Price/Kg + VAT/Kg.</p>
        <fieldset disabled={!access.writable || saving} className="mt-3">
          <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-gray-100"><tr>{['Items', 'Kgs (100 kg mix)', 'Price / Kg (UGX)', 'VAT / Kg (UGX)', 'Price / Kg incl. VAT (UGX)', 'Total (UGX)'].map(title => <th key={title} className="px-3 py-2">{title}</th>)}</tr></thead><tbody>{mix.lines.map(line => {
            const pricingKg = weights?.lines.find(item => item.id === line.id)?.kg;
            const value = lineDraft(line.id, line.item);
            const valid = value.price.trim() !== '' && value.vat.trim() !== '' && Number.isFinite(Number(value.price)) && Number(value.price) >= 0 && Number.isFinite(Number(value.vat)) && Number(value.vat) >= 0;
            const inclusive = Number(value.price) + Number(value.vat);
            return <tr key={line.id}><td className="px-3 py-2">{line.item}</td><td className="px-3 py-2">{pricingKg === undefined ? '-' : format(pricingKg)}</td>{(['price', 'vat'] as const).map(key => <td key={key} className="p-2"><input type="number" min="0" step="any" aria-label={`${line.item} ${key === 'price' ? 'Price per kg' : 'VAT per kg'}`} className={inputClass} value={value[key]} onChange={e => update({ ...draft, lines: { ...draft.lines, [line.id]: { ...value, [key]: e.target.value } } })} /></td>)}<td className="px-3 py-2">{valid && Number.isFinite(inclusive) ? format(inclusive) : '-'}</td><td className="px-3 py-2">{valid && pricingKg !== undefined && Number.isFinite(inclusive * pricingKg) ? format(inclusive * pricingKg) : '-'}</td></tr>;
          })}</tbody><tfoot className="bg-gray-100 font-semibold"><tr><td className="px-3 py-2">Total</td><td className="px-3 py-2">{weights ? format(weights.lines.reduce((sum, line) => sum + line.kg, 0)) : '-'}</td><td colSpan={3} /><td className="px-3 py-2">{result ? format(result.materialTotal) : '-'}</td></tr></tfoot></table></div>
          {<div className="mt-4 rounded-card bg-gray-100 p-3 text-sm"><p className="font-semibold">Production levels (from Mixing)</p>{(mix.levelIds ?? []).map(id => <p key={id}>{productionLevels.find(level => level.id === id)?.label}: {levelRates ? `${format(levelRates[id])} UGX/kg` : 'Save level rates in Mixing'}</p>)}<p className="mt-2">Selected levels total: {levelTotal === null ? '-' : `${format(levelTotal)} UGX/kg`}</p><label className="mt-2 block font-semibold">OH deduction (UGX/kg)<input type="number" min="0" max={levelTotal ?? undefined} step="any" className={inputClass} value={draft.ohDeduction} onChange={e => update({ ...draft, ohDeduction: e.target.value })} /></label>{ohError && <p role="alert" className="mt-2 text-red-700">{ohError}</p>}<label className="mt-2 block font-semibold">Overheads (UGX/kg)<input readOnly aria-readonly="true" className={inputClass} value={netOverhead === null ? '' : format(netOverhead)} placeholder="Select production levels in Mixing" /></label><p className="mt-2">{hasLevels ? 'Overheads = selected production level total - OH deduction.' : 'Select and save production levels for this product in Mixing.'}</p><p>Printing is included when selected as a level.</p></div>}
          <div className="mt-4 grid gap-4 sm:grid-cols-3">{editableFields.map(([key, label]) => <label key={key} className="text-sm">{label}<input type="number" min="0" step="any" className={inputClass} value={draft[key]} onChange={e => update({ ...draft, [key]: e.target.value })} /></label>)}<label className="text-sm sm:col-span-3">Profit margin scenarios (%)<input className={inputClass} value={draft.margins} onChange={e => update({ ...draft, margins: e.target.value })} /></label></div>
        </fieldset>
        <p className="mt-3 text-sm text-gray-500">Pricing weights total 100 kg; material total is divided by 100. Actual Mixing total: {weights ? `${format(weights.actualTotal)} kg` : 'not available'}. Margins are added to production cost, as in your sheet. Changing Mixing updates quantities; new or renamed materials require prices.</p>
        {incomplete && <p role="status" className="mt-3 text-sm text-gray-500">{incomplete}</p>}
        <button type="button" disabled={!access.writable || saving || !record} className="mt-4 rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60" onClick={() => void save()}>{saving ? 'Saving...' : 'Save product pricing'}</button>
      </Card>
      {result && <>
        <Card><h3 className="text-lg font-semibold text-navy">Cost of Production (UGX/kg)</h3><dl className="mt-3 grid gap-3 sm:grid-cols-2">{[['Material price / kg', result.materialKg], [`Waste (${draft.wastePercent}%)`, result.wasteKg], ['Overheads / kg', Number(draft.overheadKg)], ['Cost of Production', result.productionKg]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-gray-100 py-2"><dt>{label}</dt><dd className="font-semibold tabular-nums">{format(Number(value))}</dd></div>)}</dl></Card>
        <Card className="overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><caption className="p-4 text-left text-lg font-semibold text-navy">Profit Margin and Selling Price (UGX/kg)</caption><thead className="bg-navy text-white"><tr><th className="px-3 py-2">Profit Margin in %</th>{result.scenarios.map((scenario, index) => <th key={index} className="px-3 py-2">{scenario.percent}%</th>)}</tr></thead><tbody>{[
          ['Cost of Production', result.scenarios.map(() => result!.productionKg)], ['Margin', result.scenarios.map(item => item.margin)], ['Price before VAT', result.scenarios.map(item => item.beforeVat)], ['LED', result.scenarios.map(() => Number(draft.ledKg))], [`VAT (${draft.salesVatPercent}%)`, result.scenarios.map(item => item.vat)], ['Selling Price in UGX', result.scenarios.map(item => item.sellingKg)],
        ].map(([label, values]) => <tr key={String(label)} className={label === 'Selling Price in UGX' ? 'bg-gray-100 font-semibold text-navy' : 'border-b border-gray-100'}><th className="px-3 py-2 font-medium">{String(label)}</th>{(values as number[]).map((value, index) => <td key={index} className="px-3 py-2 tabular-nums">{format(value)}</td>)}</tr>)}</tbody></table></div></Card>
      </>}
      <details className="text-sm text-gray-500"><summary>Calculation formulas</summary><p className="mt-2">Pricing Kgs = (material Actual Mixing kg / total Actual Mixing kg) x 100. Material total = sum of pricing Kgs x (Price/Kg + VAT/Kg). Material cost/kg = total / 100. Waste = material cost/kg x waste% / 100. Overheads/kg = selected production level total - OH deduction. Production cost = material cost/kg + waste + overheads/kg. Margin = production cost x margin% / 100. Price before VAT = production cost + margin. VAT = (price before VAT + LED) x selling VAT% / 100. Selling price = price before VAT + LED + VAT. Calculations retain full precision; display rounds to two decimals.</p></details>
    </>}
  </section>;
}
