import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@erp/lib/api';
import { inventoryError } from '@erp/lib/rawInventoryApi';
import { Link } from 'react-router-dom';
import { fetchMachines, type MachineRegister } from '@erp/lib/machinesApi';

type Entry = Record<string, string | number | boolean | string[] | null> & { id: string; output_weights_kg: string[] };
const usesRolls = (department: string) => /\b(gusset|extruder|extrusion|printing|slitting)\b/i.test(department);
const usesCartons = (department: string) => /\b(bag\s*making|pouch)\b/i.test(department);
const today = () => new Date().toLocaleDateString('en-CA');
const initial = () => ({ date: today(), machine_record: '', department_master_id: '', process: '', shift: '', idle_minutes: '', item: '', cutting_size: '', pieces_per_packet: '', roll_weight_kg: '', temperature_c: '', cartons: '', waste_kg: '', operator: '', remarks: '' });
const fields = [
  ['date', 'Production date', 'date', false],
  ['idle_minutes', 'Idle time (minutes)', 'number', false],
  ['cutting_size', 'Cutting size (include unit)', 'text', false], ['pieces_per_packet', 'Pieces per packet', 'number', false],
  ['roll_weight_kg', 'Roll input weight (kg)', 'number', false], ['temperature_c', 'Set temperature (°C)', 'number', false],
  ['cartons', 'Number of cartons', 'number', false], ['waste_kg', 'Waste (kg)', 'number', true], ['operator', 'Operator(s)', 'text', false],
] as const;

export function MachineProduction() {
  const [itemSearch, setItemSearch] = useState('');
  const [stockItems, setStockItems] = useState<{ id: string; label: string }[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]), [form, setForm] = useState(initial), [weights, setWeights] = useState('');
  const [canPost, setCanPost] = useState(false), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [machine, setMachine] = useState('');
  const requestId = useRef(crypto.randomUUID());
  const [register, setRegister] = useState<MachineRegister>({ machines: [], processes: [], canAdd: false, canEdit: false });
  const selectedMachine = register.machines.find(m => m.id === form.machine_record);
  const departmentOptions = [...(register.departments ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const departmentName = departmentOptions.find(d => d.id === form.department_master_id)?.name ?? selectedMachine?.department ?? '';
  const showRoll = usesRolls(departmentName);
  const showCartons = usesCartons(departmentName);
  const filteredStockItems = stockItems.filter(item => item.label.toLowerCase().includes(itemSearch.trim().toLowerCase()));
  const availableMachines = register.machines.filter(m => m.active && (!form.department_master_id || m.departmentId === form.department_master_id));
  const supportedProcesses = register.processes.filter(p => selectedMachine?.processIds?.includes(p.id));
  async function load(filters = { from, to, machine }) {
    setLoading(true); setError('');
    try {
      const [records, machines] = await Promise.allSettled([api.get('/machine-production/', { params: { date_from: filters.from || undefined, date_to: filters.to || undefined, machine_record: filters.machine || undefined }, timeout: 15000 }), fetchMachines()]);
      if (machines.status === 'fulfilled') setRegister(machines.value);
      if (records.status === 'rejected') throw records.reason;
      setStockItems(records.value.data.stockItems ?? []); setEntries(records.value.data.entries); setCanPost(records.value.data.canPost);
      if (machines.status === 'rejected') setError('Machine options could not be loaded. You can still save a waste entry or use Filter / Reload to retry.');
    }
    catch (e) { setError(inventoryError(e)); setEntries([]); setCanPost(false); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving) return;
    setError(''); setNotice('');
    const output = weights.split(/[\s,;]+/).filter(Boolean);
    if (output.some(w => !Number.isFinite(Number(w)) || Number(w) <= 0)) { setError('Enter positive output weights separated by commas or new lines.'); return; }
    setSaving(true);
    try {
      const { data: saved } = await api.post<Entry>('/machine-production/', { ...form, id: requestId.current, date: form.date || undefined, machine_record: form.machine_record || null, idle_minutes: form.idle_minutes || null, cartons: showCartons ? form.cartons || null : null, roll_weight_kg: showRoll ? form.roll_weight_kg || null : null, pieces_per_packet: form.pieces_per_packet || null, temperature_c: form.temperature_c || null, output_weights_kg: output }, { timeout: 15000 });
      requestId.current = crypto.randomUUID(); setForm(initial()); setWeights(''); setItemSearch(''); setNotice(showRoll ? `Production record saved. Roll number: ${saved.roll_number}.` : 'Production record saved.'); await load();
    } catch (e) { setError(inventoryError(e)); }
    finally { setSaving(false); }
  }
  const display = (value: Entry[string]) => value === null || value === undefined || value === '' ? '—' : String(value);
  const total = (key: string) => entries.reduce((sum, row) => sum + Number(row[key] || 0), 0);
  const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900';
  return <div className="space-y-6 p-4 md:p-6">
    <header><h1 className="text-2xl font-semibold">Machine Production & Waste</h1><p className="mt-1 text-sm text-slate-600">Daily machine usage, roll consumption, finished output and process waste. All weights are in kg.</p><p className="text-sm text-slate-500">Production records do not post stock movements. Use inventory receipts and issues for stock changes.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
    <form onSubmit={e => { e.preventDefault(); void load(); }} className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4">
      <label className="min-w-40">From<input aria-label="From date" type="date" className={inputClass} value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} /></label>
      <label className="min-w-40">To<input aria-label="To date" type="date" className={inputClass} value={to} min={from || undefined} onChange={e => setTo(e.target.value)} /></label>
      <label className="min-w-56">Machine<select aria-label="Filter by machine" className={inputClass} value={machine} onChange={e => setMachine(e.target.value)}><option value="">All machines</option>{register.machines.map(m => <option key={m.id} value={m.id}>{m.name}{m.department ? ` · ${m.department}` : ''}{m.active ? '' : ' (inactive)'}</option>)}</select></label>
      <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-white">{loading ? 'Loading…' : 'Filter / Reload'}</button>
      <button type="button" disabled={loading} className="rounded-lg border px-4 py-2" onClick={() => { setFrom(''); setTo(''); setMachine(''); void load({ from: '', to: '', machine: '' }); }}>Clear filters</button>
    </form>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[['Records', entries.length], ['Day shift', entries.filter(row => row.shift === 'Day').length], ['Night shift', entries.filter(row => row.shift === 'Night').length], ['Output (kg)', entries.some(row => row.output_kg != null) ? total('output_kg').toFixed(3) : '—'], ['Waste (kg)', total('waste_kg').toFixed(3)]].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">{label}</p><strong className="text-xl">{value}</strong></div>)}</div>
    <Link to="/machines" className="inline-block rounded-lg border px-4 py-2">Manage machines</Link>
    {canPost && <form onSubmit={save} className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-lg font-semibold">New daily entry</h2><p className="text-sm text-slate-500">Only Waste (kg) is required. The date defaults to today.</p>{!register.machines.some(m => m.active) && <p className="text-sm text-amber-800">You can add machines in Inventory → Machines whenever needed.</p>}<fieldset disabled={saving} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">Department<select className={inputClass} value={form.department_master_id} onChange={e => { setForm({ ...form, department_master_id: e.target.value, machine_record: '', process: '', cartons: '', roll_weight_kg: '' }); requestId.current = crypto.randomUUID(); }}><option value="">Select a department</option>{departmentOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>{form.department_master_id && !availableMachines.length && <span className="text-xs text-slate-500">No active machines in this department. You can still record department waste.</span>}</label>
      <label className="text-sm">Machine<select className={inputClass} value={form.machine_record} onChange={e => { const selected = register.machines.find(m => m.id === e.target.value); const process = register.processes.find(p => selected?.processIds?.includes(p.id)); setForm({ ...form, machine_record: e.target.value, department_master_id: selected?.departmentId ?? form.department_master_id, process: process?.name ?? '', cartons: '', roll_weight_kg: '' }); requestId.current = crypto.randomUUID(); }}><option value="">Select a machine</option>{availableMachines.map(m => <option key={m.id} value={m.id}>{m.name} · {m.department}</option>)}</select></label>
      {showRoll && <label className="text-sm">Roll number (automatic)<input readOnly className={inputClass} value={`ROLL-${(form.date || today()).replaceAll('-', '')}-####`} /><span className="text-xs text-slate-500">The daily sequence is assigned when saved.</span></label>}

      <label className="text-sm">Process{supportedProcesses.length ? <select className={inputClass} value={form.process} onChange={e => { setForm({ ...form, process: e.target.value }); requestId.current = crypto.randomUUID(); }}><option value="">Select a process</option>{supportedProcesses.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}</select> : <input className={inputClass} maxLength={150} value={form.process} onChange={e => { setForm({ ...form, process: e.target.value }); requestId.current = crypto.randomUUID(); }} />}</label>
      <label className="text-sm">Shift<select className={inputClass} value={form.shift} onChange={e => { setForm({ ...form, shift: e.target.value }); requestId.current = crypto.randomUUID(); }}><option value="">Select a shift</option><option value="Day">Day</option><option value="Night">Night</option></select></label>
      <div className="text-sm"><label className="block">Search stock items<input type="search" className={inputClass} placeholder="Type to filter, e.g. LD" value={itemSearch} onChange={e => { setItemSearch(e.target.value); setForm({ ...form, item: '' }); requestId.current = crypto.randomUUID(); }} /></label><label className="mt-2 block">Item / bag size<select className={inputClass} value={form.item} onChange={e => { setForm({ ...form, item: e.target.value }); requestId.current = crypto.randomUUID(); }}><option value="">Select a stock item</option>{filteredStockItems.map(item => <option key={item.id} value={item.label}>{item.label}</option>)}</select>{!stockItems.length && <span className="text-xs text-slate-500">No stock items available. Add items in Finished Goods, then use Filter / Reload.</span>}{!!stockItems.length && !filteredStockItems.length && <span className="text-xs text-slate-500">No stock items match your search.</span>}</label></div>
      {fields.filter(([key]) => (key !== 'cartons' || showCartons) && (key !== 'roll_weight_kg' || showRoll)).map(([key, label, type, required]) => <label key={key} className="text-sm">{label}{required ? ' *' : ''}<input className={inputClass} type={type} required={required} max={type === 'date' ? today() : undefined} min={type === 'number' ? (key === 'roll_weight_kg' ? '0.001' : '0') : undefined} step={type === 'number' ? (['roll_weight_kg', 'waste_kg'].includes(key) ? '0.001' : key === 'temperature_c' ? '0.01' : '1') : undefined} value={String(form[key])} onChange={e => { setForm({ ...form, [key]: e.target.value }); requestId.current = crypto.randomUUID(); }} /></label>)}
    </div>
    <label className="block text-sm">Output weights (kg)<textarea className={inputClass} rows={3} placeholder="6.4, 6.4, 6.5 — enter each measured output weight" value={weights} onChange={e => { setWeights(e.target.value); requestId.current = crypto.randomUUID(); }} /><span className="text-slate-500">Enter each measurement separately; repeated weights can be entered multiple times. Total output: {weights.split(/[\s,;]+/).filter(Boolean).reduce((s, v) => s + (Number(v) || 0), 0).toFixed(3)} kg.</span></label>
    <label className="block text-sm">Remarks<textarea className={inputClass} maxLength={5000} value={form.remarks} onChange={e => { setForm({ ...form, remarks: e.target.value }); requestId.current = crypto.randomUUID(); }} /></label>
    <button className="rounded-lg bg-blue-700 px-5 py-2 text-white">{saving ? 'Saving…' : 'Save daily entry'}</button></fieldset></form>}
    <section className="overflow-x-auto rounded-xl border bg-white"><h2 className="p-4 text-lg font-semibold">Daily production register</h2><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Date / shift', 'Machine / process', 'Department', 'Item / cutting', 'Idle time', 'Roll / input kg', 'Output kg', 'Cartons / pieces', 'Temperature', 'Waste kg / %', 'Operator / remarks'].map(s => <th key={s} className="whitespace-nowrap p-3">{s}</th>)}</tr></thead><tbody>{entries.map(row => <tr key={row.id} className="border-t">
      <td className="p-3">{display(row.date)}<br />{display(row.shift)}</td><td className="p-3">{display(row.machine)}<br />{display(row.process)}</td><td className="p-3">{display(row.department)}</td><td className="p-3">{display(row.item)}<br />{display(row.cutting_size)}</td><td className="whitespace-nowrap p-3">{row.idle_minutes == null ? '—' : display(row.idle_minutes) + ' min'}</td><td className="p-3">{usesRolls(String(row.department ?? '')) ? <>{display(row.roll_number)}<br />{display(row.roll_weight_kg)}</> : '—'}</td><td className="p-3"><strong>{display(row.output_kg)}</strong><details><summary>Measurements</summary>{row.output_weights_kg.join(', ')}</details></td><td className="p-3">{usesCartons(String(row.department ?? '')) && <>{display(row.cartons)} cartons<br /></>}{row.pieces_per_packet == null ? '—' : display(row.pieces_per_packet) + ' pcs / packet'}</td><td className="p-3">{row.temperature_c == null ? '—' : display(row.temperature_c) + ' °C'}</td><td className="p-3">{display(row.waste_kg)}<br />{display(row.waste_percent)}%</td><td className="max-w-xs whitespace-pre-wrap p-3">{display(row.operator)}<br />{display(row.remarks)}</td>
    </tr>)}</tbody></table>{!entries.length && <p className="p-5 text-slate-500">{loading ? 'Loading production records…' : error ? 'Records could not be loaded. Use Filter / Reload to retry.' : 'No production records for these filters.'}</p>}<p className="p-4 text-xs text-slate-500">Waste % = waste ÷ (output + waste) × 100. Roll input and output may span different reporting periods.</p></section>
  </div>;
}
