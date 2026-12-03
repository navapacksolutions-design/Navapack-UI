import { useConfirmSharedSave } from '@erp/context/SharedEntriesContext';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ENTRY_INPUT, SearchSelect } from './SearchSelect';
import { rawBagKilograms } from '@erp/lib/rawBagReceipt';
import { useUnits } from '@erp/lib/unitsApi';
import type { FinishedReceiptPricing } from '@erp/lib/finishedGoodsData';

export interface InventoryOption { id: string; name: string; category: string; unit: string; available: number | null; openingDate?: string; detail?: string; fields?: [string, string][]; pieces?: number | null; customer?: string }
export interface InventoryEntry { requestId?: string; bagCount?: number; kgPerBag?: string; sourceCategory?: 'LOCAL' | 'IMPORTED'; movementPurpose?: 'transfer' | 'waste' | 'adjustment'; date: string; materialId: string; quantity: number; reference: string; remarks: string; customer?: string; pieces?: number; receiptPricing?: FinishedReceiptPricing }
const today = () => new Date().toLocaleDateString('en-CA');
export function InventoryMovementModal({ direction, title, options, categories, initialCategory, onClose, onSave, finishedGoods = false, rawMaterials = false, saveBlockedReason = '', saveNotice = 'Entries are saved to the shared backend. Wait for save confirmation.' }: {
  direction: 'IN' | 'OUT'; title: string; options: InventoryOption[]; categories: [string, string][];
  initialCategory: string; onClose: () => void; onSave: (entry: InventoryEntry) => void | Promise<void>; finishedGoods?: boolean; rawMaterials?: boolean; saveNotice?: string; saveBlockedReason?: string;
}) {
  const confirmSave = useConfirmSharedSave();
  const [sourceCategory, setSourceCategory] = useState<'' | 'LOCAL' | 'IMPORTED'>('');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [bags, setBags] = useState(''), [kgPerBag, setKgPerBag] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [name, setName] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [date, setDate] = useState(today);
  const [quantity, setQuantity] = useState('');
  const [receiptUnit, setReceiptUnit] = useState<'kg' | 'carton'>('kg');
  const [cartons, setCartons] = useState('');
  const [kgPerCarton, setKgPerCarton] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [currency, setCurrency] = useState('UGX');
  const [reference, setReference] = useState('');
  const [remarks, setRemarks] = useState('');
  const [movementPurpose,setMovementPurpose]=useState<'transfer'|'waste'|'adjustment'>('transfer');
  const [customer, setCustomer] = useState('');
  const [pieces, setPieces] = useState('');
  const [error, setError] = useState('');
  const [saving,setSaving]=useState(false);
  const requestId=useRef(crypto.randomUUID());
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const locked = useRef(false);
  const selected = options.find(option => option.id === materialId);
  const unit = selected?.unit.trim().toLowerCase();
  const canPriceReceipt = finishedGoods && direction === 'IN' && (unit === 'kg' || unit === 'ctn');
  const byCarton = canPriceReceipt && (unit === 'ctn' || receiptUnit === 'carton');
  const totalKg = byCarton ? Number((Number(cartons) * Number(kgPerCarton)).toFixed(6)) : Number(quantity);
  const canReceiveBags = rawMaterials && direction === 'IN' && (!selected || unit === 'kg');
  const byBag = canReceiveBags && selectedUnit === 'bag';
  const bagKg = byBag ? rawBagKilograms(bags, kgPerBag) : null;
  const stockQuantity = byBag ? (bagKg ?? 0) : byCarton && unit === 'ctn' ? Number(cartons) : totalKg;
  const totalPrice = Number(unitPrice) * totalKg;
  const showPrice = canPriceReceipt && unitPrice !== '' && stockQuantity > 0 && Number.isFinite(totalPrice);
  const formatPrice = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 6 });
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); if(!locked.current)close.current(); }
      if (event.key === 'Tab') {
        const elements = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button, input, select, textarea') ?? []);
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, []);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked.current) return;
    if(saveBlockedReason){setError(saveBlockedReason);return;}
    if (rawMaterials && direction === 'IN' && !sourceCategory) { setError('Select Local or Imported.'); return; }
    if (rawMaterials && (!selectedUnit || (!byBag && selectedUnit !== selected?.unit))) { setError('Select the material’s inventory unit from Units.'); return; }
    if (byBag && bagKg === null) { setError('Enter a positive whole number of bags and kg per bag with up to six decimals.'); return; }
    if (!selected || !date || !Number.isFinite(stockQuantity) || stockQuantity <= 0) {
      setError(`Select a ${finishedGoods ? 'product' : 'material'}, a date and a quantity greater than zero.`); return;
    }
    if (byCarton && (!Number.isSafeInteger(Number(cartons)) || Number(cartons) <= 0 || !Number.isFinite(totalKg) || totalKg <= 0)) {
      setError('Enter a positive carton count and average kg per carton.'); return;
    }
    if (canPriceReceipt && (byCarton || unitPrice !== '') && (!showPrice || Number(unitPrice) < 0 || !/^[A-Z]{3}$/.test(currency))) {
      setError('Enter a valid price and a three-letter currency code.'); return;
    }
    const receiptPricing: FinishedReceiptPricing | undefined = showPrice ? {
      currency, unitPrice: Number(unitPrice), priceBasis: 'kg',
      ...(byCarton ? { cartons: Number(cartons), kgPerCarton: Number(kgPerCarton) } : {}),
    } : undefined;
    if (selected.openingDate && date < selected.openingDate) { setError(`The reference ledger begins on ${selected.openingDate}. Choose that date or later.`); return; }
    if (finishedGoods && direction === 'IN' && pieces !== '' && (!Number.isSafeInteger(Number(pieces)) || Number(pieces) <= 0)) { setError('Pieces must be a positive whole number or left unrecorded.'); return; }
    locked.current = true;
    setSaving(true);setError('');
    try {
      await onSave({ requestId:requestId.current,...(byBag ? { bagCount: Number(bags), kgPerBag } : {}),...(rawMaterials && direction === 'IN' && sourceCategory ? {sourceCategory} : {}),movementPurpose: finishedGoods && direction==='OUT' ? movementPurpose : undefined, date, materialId, quantity: stockQuantity, receiptPricing, reference: reference.trim(), remarks: remarks.trim(), ...(finishedGoods ? { customer: customer.trim(), ...(direction === 'IN' && pieces !== '' ? { pieces: Number(pieces) } : {}) } : {}) });
      await confirmSave();
      onClose();
    } catch(e) { setError(e instanceof Error?e.message:'Unable to save. Reload the store before retrying.'); }
    finally {locked.current=false;setSaving(false);}
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onMouseDown={event => { if (event.target === event.currentTarget&&!locked.current) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-card bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-gray-200 p-5"><h2 id="inventory-dialog-title" className="text-lg font-semibold text-navy">{title} — Stock {direction}</h2><button data-button-icon disabled={saving} type="button" aria-label="Close" onClick={onClose}><X size={20} /></button></div>
      <form onSubmit={submit} className="space-y-4 p-5">
        <fieldset disabled={saving} className="space-y-4">
        <p className="text-xs text-gray-500">{saveNotice}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-gray-600">Date<input type="date" required value={date} min={selected?.openingDate} onChange={event => setDate(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label>
          <label className="text-sm text-gray-600">{finishedGoods ? 'Category' : 'Material Category'}<select value={category} onChange={event => { setCategory(event.target.value); setSelectedUnit(''); setMaterialId(''); setName(''); setPieces(''); setCustomer(''); }} className={`${ENTRY_INPUT} mt-1`}>{categories.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        </div>
        {rawMaterials && direction === 'IN' && <label className="block text-sm text-gray-600">Source category<select required value={sourceCategory} onChange={e => setSourceCategory(e.target.value as typeof sourceCategory)} className={ENTRY_INPUT}><option value="">Select category</option><option value="LOCAL">Local</option><option value="IMPORTED">Imported</option></select></label>}
        {rawMaterials && <RawMaterialUnitSelect value={selectedUnit} inventoryUnit={selected?.unit} allowBags={canReceiveBags} onChange={setSelectedUnit} />}
        <div><label htmlFor="inventory-material" className="mb-1 block text-sm text-gray-600">{finishedGoods ? 'Product / Variant' : 'Material / Grade'}</label><SearchSelect inputId="inventory-material" label={finishedGoods ? 'Product / Variant' : 'Material / Grade'} value={name} options={options.filter(option => option.category === category && (!byBag || option.unit.trim().toLowerCase() === 'kg')).map(option => ({ ...option, detail: option.detail ?? option.unit }))} onChange={value => { setName(value); setMaterialId(''); setPieces(''); setCustomer(''); }} onSelect={option => { const record = options.find(item => item.id === option.id)!; setName(option.name); setMaterialId(option.id); if (rawMaterials) setSelectedUnit(current => current === 'bag' && direction === 'IN' && record.unit.trim().toLowerCase() === 'kg' ? 'bag' : record.unit); setPieces(record.pieces == null ? '' : String(record.pieces)); setCustomer(record.customer ?? ''); }} /></div>
        {selected?.fields && <div className="grid gap-3 rounded-card bg-gray-50 p-3 sm:grid-cols-2">{selected.fields.map(([label, value]) => <div key={label} className="text-sm text-gray-600"><span className="block">{label}</span><span className="font-medium text-gray-900">{value}</span></div>)}</div>}
        {finishedGoods && <div><label className="block text-sm text-gray-600">Pieces<input type="number" min="1" step="1" readOnly={direction === 'OUT'} disabled={!selected} value={pieces} placeholder="Not recorded" onChange={event => setPieces(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label><p className="mt-1 text-xs text-gray-500">Pieces per package, when applicable. Stock quantity remains in the selected unit.</p></div>}
        {selected && <p className="text-sm text-gray-500">{finishedGoods ? 'Current Stock' : 'Available'}: {selected.available === null ? 'Not recorded' : `${selected.available.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${selected.unit}`}</p>}
        {direction === 'OUT' && selected?.available != null && Number(quantity) > selected.available && <p role="status" className="text-xs text-amber-700">Quantity exceeds the recorded balance. This simulation allows the entry.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {canPriceReceipt && unit === 'kg' && <label className="text-sm text-gray-600">Receive by<select className={`${ENTRY_INPUT} mt-1`} value={receiptUnit} onChange={event => { setReceiptUnit(event.target.value === 'carton' ? 'carton' : 'kg'); setUnitPrice(''); }}><option value="kg">Kilograms</option><option value="carton">Cartons</option></select></label>}
          {byBag ? <>
            <label className="text-sm text-gray-600">Number of bags<input className={ENTRY_INPUT} type="number" min="1" max="2147483647" step="1" required value={bags} onChange={e => setBags(e.target.value)} /></label>
            <label className="text-sm text-gray-600">kg per bag<input className={ENTRY_INPUT} type="number" min="0.000001" step="0.000001" required value={kgPerBag} onChange={e => setKgPerBag(e.target.value)} /></label>
            <p aria-live="polite" className="col-span-full rounded-card bg-emerald-50 p-3 text-sm text-emerald-900">{bagKg === null ? 'Enter bags and kg per bag to calculate total weight.' : bags + ' bags × ' + kgPerBag + ' kg = ' + formatPrice(bagKg) + ' kg total'}</p>
          </> : byCarton ? <>
            <label className="text-sm text-gray-600">Cartons<input className={`${ENTRY_INPUT} mt-1`} type="number" min="1" step="1" required value={cartons} onChange={event => setCartons(event.target.value)} /></label>
            <label className="text-sm text-gray-600">Average kg per carton<input className={`${ENTRY_INPUT} mt-1`} type="number" min="0.000001" step="any" required value={kgPerCarton} onChange={event => setKgPerCarton(event.target.value)} /></label>
          </> : <label className="text-sm text-gray-600">{rawMaterials ? (direction === 'IN' ? 'Stock IN quantity' : 'Stock OUT quantity') : canPriceReceipt ? 'Quantity (kg)' : 'Quantity'}<input type="number" required min="0.000001" step="any" value={quantity} onChange={event => setQuantity(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label>}
          {canPriceReceipt && <>
            <label className="text-sm text-gray-600">Price per kg<input className={`${ENTRY_INPUT} mt-1`} type="number" min="0" step="any" required={byCarton} value={unitPrice} onChange={event => setUnitPrice(event.target.value)} /></label>
            <label className="text-sm text-gray-600">Currency<input className={`${ENTRY_INPUT} mt-1`} placeholder="e.g. UGX" maxLength={3} pattern="[A-Z]{3}" required={byCarton || unitPrice !== ''} value={currency} onChange={event => setCurrency(event.target.value.toUpperCase())} /></label>
          </>}
          {canPriceReceipt && totalKg > 0 && <p aria-live="polite" className="col-span-full rounded-card bg-emerald-50 p-3 text-sm text-emerald-900">
            <strong>{formatPrice(totalKg)} kg total</strong>{showPrice && <> · {currency} {formatPrice(Number(unitPrice))} per kg · {currency} {formatPrice(totalPrice)} total cost</>}
          </p>}
          {!rawMaterials && <label className="text-sm text-gray-600">Unit<input readOnly value={selected?.unit ?? ''} className={`${ENTRY_INPUT} mt-1 bg-gray-50`} /></label>}
        </div>
        {finishedGoods && direction === 'OUT' && <label className="block text-sm text-gray-600">Customer / Destination<input value={customer} onChange={event => setCustomer(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label>}
        {finishedGoods&&direction==='OUT'&&<label className="block text-sm">Non-sales Stock OUT purpose<select className={ENTRY_INPUT} value={movementPurpose} onChange={e=>setMovementPurpose(e.target.value as typeof movementPurpose)}><option value="transfer">Transfer</option><option value="waste">Waste</option><option value="adjustment">Approved adjustment (Admin confirmation)</option></select><span className="text-xs">Customer sales must use confirmed Sales Order dispatch. Adjustments require Admin approval, reference and reason.</span></label>}
        <label className="block text-sm text-gray-600">Reference<input value={reference} onChange={event => setReference(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label>
        <label className="block text-sm text-gray-600">Remarks<textarea value={remarks} onChange={event => setRemarks(event.target.value)} className={`${ENTRY_INPUT} mt-1`} /></label>
        {saveBlockedReason&&<p role="status" className="text-sm text-amber-800">{saveBlockedReason}</p>}{error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 flex-wrap max-w-full"><button type="button" onClick={onClose} className="rounded-card border border-gray-200 px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving||!!saveBlockedReason} className="rounded-card bg-navy px-4 py-2 text-sm font-medium text-white">{saving?'Saving…':`Save Stock ${direction}`}</button></div>
        </fieldset>
      </form>
    </div>
  </div>;
}

function RawMaterialUnitSelect({ value, inventoryUnit, allowBags = false, onChange }: { value: string; inventoryUnit?: string; allowBags?: boolean; onChange: (value: string) => void }) {
  const { units, loading, error, reload } = useUnits();
  const available = units.some(unit => unit.code === inventoryUnit);
  return <label className="block text-sm text-gray-600">Unit<select required disabled={loading && !inventoryUnit && !allowBags} value={value} onChange={e => onChange(e.target.value)} className={ENTRY_INPUT}><option value="">{loading ? 'Loading units…' : 'Select unit'}</option>{inventoryUnit && !available && <option value={inventoryUnit}>{inventoryUnit} (material’s saved unit)</option>}{allowBags && <><option value="bag">Bag</option>{!inventoryUnit && !units.some(unit => unit.code === 'kg') && <option value="kg">kg — Kilograms</option>}</>}{units.filter(unit => !allowBags || unit.code.toLowerCase() !== 'bag').map(unit => <option key={unit.id} value={unit.code} disabled={!!inventoryUnit && unit.code !== inventoryUnit}>{unit.code} — {unit.name}</option>)}</select><span className="text-xs">{allowBags ? 'Bag receipts are converted to kg using the weight entered below.' : 'Materials use their configured inventory unit. Add missing units in Masters → Units.'}</span>{error && <span role="alert" className="block text-red-700">{error} <button type="button" onClick={reload}>Retry units</button></span>}</label>;
}
