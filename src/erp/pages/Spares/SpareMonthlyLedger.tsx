import { formatSpareMoney } from '@erp/lib/spareMoney';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@erp/lib/api';
import { inventoryError } from '@erp/lib/rawInventoryApi';
interface Row { id: string; code: string; name: string; unit: string; opening_date: string | null; opening_quantity: string | null; stock_in: string; stock_out: string; closing_quantity: string | null; unit_price: string | null; price_date: string | null; total_amount: string | null; status: string }
interface Transaction { id: string; item_code: string; date: string | null; type: string; quantity: string; unit: string; reference: string; recorded_at: string }
interface Report { rows: Row[]; transactions: Transaction[]; total_known_amount: string; incomplete_items: number; can_set_price: boolean }
const today = () => new Date().toLocaleDateString('en-CA');
export function SpareMonthlyLedger({ revision }: { revision: number }) {
  const [month, setMonth] = useState(today().slice(0, 7)), [search, setSearch] = useState('');
  const [report, setReport] = useState<Report>(), [loading, setLoading] = useState(true), [error, setError] = useState(''), [downloading, setDownloading] = useState(false);
  const [priceRow, setPriceRow] = useState<Row>(), [price, setPrice] = useState(''), [priceDate, setPriceDate] = useState(today());
  const [saving, setSaving] = useState(false), [refresh, setRefresh] = useState(0);
  const requestId = useRef(crypto.randomUUID());
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setReport(undefined);
    void api.get<Report>('/spares/monthly-ledger/', { params: { month, search }, timeout: 20000 }).then(({ data }) => { if (active) setReport(data); }).catch(e => { if (active) setError(inventoryError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [month, search, revision, refresh]);
  async function download() {
    if (downloading) return; setDownloading(true); setError('');
    try {
      const { data } = await api.get<Blob>('/spares/monthly-ledger/', { params: { month, search, download: 'xlsx' }, responseType: 'blob', timeout: 60000 });
      if (!data.type.includes('spreadsheetml')) throw new Error('The server did not return an Excel workbook.');
      const url = URL.createObjectURL(data), link = document.createElement('a'); link.href = url; link.download = `spares-${month}.xlsx`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(e instanceof Error && !(e as { response?: unknown }).response ? e.message : inventoryError(e)); }
    finally { setDownloading(false); }
  }
  async function savePrice(e: FormEvent) {
    e.preventDefault(); if (!priceRow || saving) return; setSaving(true); setError('');
    try { await api.post(`/spares/${priceRow.id}/unit-prices/`, { request_id: requestId.current, date: priceDate, price }, { timeout: 15000 }); setPriceRow(undefined); setRefresh(v => v + 1); }
    catch (cause) { setError(inventoryError(cause)); } finally { setSaving(false); }
  }
  const cell = (value: string | null) => value ?? 'Unknown';
  return <section id="monthly-spares-ledger" className="scroll-mt-6 space-y-4 rounded-xl border bg-white p-4">
    <div className="flex flex-wrap items-end gap-4"><div className="mr-auto"><h2 className="text-xl font-semibold">Monthly spares ledger</h2><p className="text-sm text-slate-500">Closing = Opening + IN − OUT. Closing carries forward to next month’s opening.</p></div>
      <label>Month<input className="mt-1 block rounded border p-2" type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></label>
      <label>Spare / code<input className="mt-1 block rounded border p-2" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <button type="button" className="rounded border px-4 py-2" disabled={loading} onClick={() => setRefresh(v => v + 1)}>Reload ledger</button>
      <button type="button" className="rounded bg-slate-900 px-4 py-2 text-white" disabled={loading || downloading || !report} onClick={() => void download()}>{downloading ? 'Downloading…' : 'Download Excel'}</button>
    </div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {priceRow && <form className="rounded border bg-slate-50 p-3" onSubmit={savePrice}><strong>{priceRow.name}</strong><fieldset disabled={saving} className="flex flex-wrap items-end gap-3"><label>Effective date<input required type="date" max={today()} value={priceDate} className="block rounded border p-2" onChange={e => { setPriceDate(e.target.value); requestId.current = crypto.randomUUID(); }} /></label><label>Price per {priceRow.unit}<input required type="number" min="0" step="0.000001" value={price} className="block rounded border p-2" onChange={e => { setPrice(e.target.value); requestId.current = crypto.randomUUID(); }} /></label><button className="rounded border px-4 py-2">{saving ? 'Saving…' : 'Save dated price'}</button><button type="button" className="rounded border px-4 py-2" onClick={() => setPriceRow(undefined)}>Cancel</button></fieldset></form>}
    {loading ? <p role="status">Loading monthly ledger…</p> : report && <>
      <p className="text-sm">Known closing amount: <strong>{formatSpareMoney(report.total_known_amount)}</strong> · Incomplete items: <strong>{report.incomplete_items}</strong></p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Code / spare', 'Unit', 'Opening spares', 'IN', 'OUT', 'Closing spares', 'Price per unit', 'Total amount', 'Status / price'].map(h => <th className="whitespace-nowrap p-3" key={h}>{h}</th>)}</tr></thead><tbody>{report.rows.map(row => <tr className="border-t" key={row.id}><td className="p-3">{row.code}<br />{row.name}</td><td className="p-3">{row.unit}</td><td className="p-3">{cell(row.opening_quantity)}{row.opening_date && <span className="block text-xs text-slate-500">Initial count: {row.opening_date}</span>}</td><td className="p-3">{row.stock_in}</td><td className="p-3">{row.stock_out}</td><td className="p-3 font-semibold">{cell(row.closing_quantity)}</td><td className="p-3">{formatSpareMoney(row.unit_price)}<br /><span className="text-xs text-slate-500">{row.price_date}</span></td><td className="p-3 font-semibold">{formatSpareMoney(row.total_amount)}</td><td className="p-3">{row.status}{report.can_set_price && <button type="button" className="mt-1 block rounded border px-2 py-1" disabled={saving} onClick={() => { setPriceRow(row); setPrice(row.unit_price ?? ''); setPriceDate(month > today().slice(0, 7) ? today() : `${month}-01`); requestId.current = crypto.randomUUID(); }}>Set unit price</button>}</td></tr>)}</tbody></table>{!report.rows.length && <p className="p-4">No matching spare items.</p>}</div>
      <p className="text-xs text-slate-500">Amount = closing quantity × latest dated price on/before month end. Unknown openings and prices stay unknown. Backdated entries update the affected month and later openings.</p>
      <details><summary className="cursor-pointer font-medium">Dated records ({report.transactions.length})</summary><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Date', 'Spare', 'Type', 'Quantity', 'Unit', 'Reference', 'Recorded at'].map(h => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{report.transactions.map(t => <tr className="border-t" key={t.id}><td className="p-2">{t.date ?? 'Date missing'}</td><td className="p-2">{t.item_code}</td><td className="p-2">{t.type}</td><td className="p-2">{t.quantity}</td><td className="p-2">{t.unit}</td><td className="p-2">{t.reference}</td><td className="p-2">{new Date(t.recorded_at).toLocaleString()}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
