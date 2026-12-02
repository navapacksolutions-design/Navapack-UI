import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@erp/lib/api';
import { inventoryError } from '@erp/lib/rawInventoryApi';
import { Link } from 'react-router-dom';
import { fetchMachines, type MachineRegister } from '@erp/lib/machinesApi';

type Entry = Record<string, string | number | boolean | string[]> & { id: string; output_weights_kg: string[] };
const today = () => new Date().toLocaleDateString('en-CA');
const initial = () => ({ date: today(), machine_record: '', process: '', shift: '', start_time: '', end_time: '', overnight: false, idle_minutes: '0', item: '', cutting_size: '', pieces_per_packet: '', roll_number: '', roll_weight_kg: '', temperature_c: '', cartons: '0', waste_kg: '0', operator: '', remarks: '' });
const fields = [
  ['date', 'Production date', 'date', true], ['shift', 'Shift', 'text', true],
  ['start_time', 'Start time', 'time', true], ['end_time', 'End time', 'time', true], ['idle_minutes', 'Idle time (minutes)', 'number', true],
  ['item', 'Item / bag size', 'text', true], ['cutting_size', 'Cutting size (include unit)', 'text', false], ['pieces_per_packet', 'Pieces per packet', 'number', false],
  ['roll_number', 'Roll number(s)', 'text', false], ['roll_weight_kg', 'Roll input weight (kg)', 'number', true], ['temperature_c', 'Set temperature (°C)', 'number', false],
  ['cartons', 'Number of cartons', 'number', true], ['waste_kg', 'Waste (kg)', 'number', true], ['operator', 'Operator(s)', 'text', true],
] as const;

export function MachineProduction() {
  const [entries, setEntries] = useState<Entry[]>([]), [form, setForm] = useState(initial), [weights, setWeights] = useState('');
  const [canPost, setCanPost] = useState(false), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [machine, setMachine] = useState('');
  const requestId = useRef(crypto.randomUUID());
  const [register, setRegister] = useState<MachineRegister>({ machines: [], processes: [], canAdd: false, canEdit: false });
  const selectedMachine = register.machines.find(m => m.id === form.machine_record);
  const supportedProcesses = register.processes.filter(p => selectedMachine?.processIds?.includes(p.id));
  async function load() {
    setLoading(true); setError('');
    try { const [{ data }, machines] = await Promise.all([api.get('/machine-production/', { params: { date_from: from || undefined, date_to: to || undefined, machine: machine || undefined }, timeout: 15000 }), fetchMachines()]); setEntries(data.entries); setCanPost(data.canPost); setRegister(machines); }
    catch (e) { setError(inventoryError(e)); setEntries([]); setCanPost(false); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  async function save(event: FormEvent) {
    event.preventDefault(); if (saving) return;
    setError(''); setNotice('');
    const output = weights.split(/[\s,;]+/).filter(Boolean);
    if (!output.length || output.some(w => !Number.isFinite(Number(w)) || Number(w) <= 0)) { setError('Enter positive output weights separated by commas or new lines.'); return; }
    setSaving(true);
    try {
      await api.post('/machine-production/', { ...form, id: requestId.current, pieces_per_packet: form.pieces_per_packet || null, temperature_c: form.temperature_c || null, output_weights_kg: output }, { timeout: 15000 });
      requestId.current = crypto.randomUUID(); setForm(initial()); setWeights(''); setNotice('Production record saved to the server.'); await load();
    } catch (e) { setError(inventoryError(e)); }
    finally { setSaving(false); }
  }
  const total = (key: string) => entries.reduce((sum, row) => sum + Number(row[key] || 0), 0);
  const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900';
  return <div className="space-y-6 p-4 md:p-6">
    <header><h1 className="text-2xl font-semibold">Machine Production & Waste</h1><p className="mt-1 text-sm text-slate-600">Daily machine usage, roll consumption, finished output and process waste. All weights are in kg.</p><p className="text-sm text-slate-500">Production records do not post stock movements. Use inventory receipts and issues for stock changes.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
    <form onSubmit={e => { e.preventDefault(); void load(); }} className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4">
      <label>From<input aria-label="From date" type="date" className={inputClass} value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>To<input aria-label="To date" type="date" className={inputClass} value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
      <label>Machine<input className={inputClass} value={machine} onChange={e => setMachine(e.target.value)} /></label>
      <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-white">{loading ? 'Loading…' : 'Filter / Reload'}</button>
    </form>
    <div className="grid gap-3 sm:grid-cols-4">{[['Records', entries.length], ['Running hours', (total('running_minutes') / 60).toFixed(2)], ['Output (kg)', total('output_kg').toFixed(3)], ['Waste (kg)', total('waste_kg').toFixed(3)]].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">{label}</p><strong className="text-xl">{value}</strong></div>)}</div>
    <Link to="/machines" className="inline-block rounded-lg border px-4 py-2">Manage machines</Link>
    {canPost && <form onSubmit={save} className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-lg font-semibold">New daily entry</h2>{!register.machines.some(m => m.active) && <p className="text-sm text-amber-800">Add an active machine in Inventory → Machines before recording production.</p>}<fieldset disabled={saving} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">Machine *<select required className={inputClass} value={form.machine_record} onChange={e => { const selected = register.machines.find(m => m.id === e.target.value); const process = register.processes.find(p => selected?.processIds?.includes(p.id)); setForm({ ...form, machine_record: e.target.value, process: process?.name ?? '' }); requestId.current = crypto.randomUUID(); }}><option value="">Select a machine</option>{register.machines.filter(m => m.active).map(m => <option key={m.id} value={m.id}>{m.name} · {m.department}</option>)}</select></label>
      <label className="text-sm">Process *{supportedProcesses.length ? <select required className={inputClass} value={form.process} onChange={e => { setForm({ ...form, process: e.target.value }); requestId.current = crypto.randomUUID(); }}><option value="">Select a process</option>{supportedProcesses.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}</select> : <input required className={inputClass} maxLength={150} value={form.process} onChange={e => { setForm({ ...form, process: e.target.value }); requestId.current = crypto.randomUUID(); }} />}</label>
      {fields.map(([key, label, type, required]) => <label key={key} className="text-sm">{label}{required ? ' *' : ''}<input className={inputClass} type={type} required={required} max={type === 'date' ? today() : undefined} min={type === 'number' ? (key === 'roll_weight_kg' ? '0.001' : '0') : undefined} step={type === 'number' ? (['roll_weight_kg', 'waste_kg'].includes(key) ? '0.001' : key === 'temperature_c' ? '0.01' : '1') : undefined} value={String(form[key])} onChange={e => { setForm({ ...form, [key]: e.target.value }); requestId.current = crypto.randomUUID(); }} /></label>)}
    </div><label className="flex gap-2 text-sm"><input type="checkbox" checked={form.overnight} onChange={e => { setForm({ ...form, overnight: e.target.checked }); requestId.current = crypto.randomUUID(); }} /> Ends the following day (overnight shift)</label>
    <label className="block text-sm">Output weights (kg) *<textarea required className={inputClass} rows={3} placeholder="6.4, 6.4, 6.5 — enter each measured output weight" value={weights} onChange={e => { setWeights(e.target.value); requestId.current = crypto.randomUUID(); }} /><span className="text-slate-500">Enter each measurement separately; repeated weights can be entered multiple times. Total output: {weights.split(/[\s,;]+/).filter(Boolean).reduce((s, v) => s + (Number(v) || 0), 0).toFixed(3)} kg.</span></label>
    <label className="block text-sm">Remarks<textarea className={inputClass} maxLength={5000} value={form.remarks} onChange={e => { setForm({ ...form, remarks: e.target.value }); requestId.current = crypto.randomUUID(); }} /></label>
    <button className="rounded-lg bg-blue-700 px-5 py-2 text-white">{saving ? 'Saving…' : 'Save daily entry'}</button></fieldset></form>}
    <section className="overflow-x-auto rounded-xl border bg-white"><h2 className="p-4 text-lg font-semibold">Daily production register</h2><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Date / shift', 'Machine / process', 'Item / cutting', 'Time / idle', 'Roll / input kg', 'Output kg', 'Cartons / pieces', 'Temperature', 'Waste kg / %', 'Operator / remarks'].map(s => <th key={s} className="whitespace-nowrap p-3">{s}</th>)}</tr></thead><tbody>{entries.map(row => <tr key={row.id} className="border-t">
      <td className="p-3">{String(row.date)}<br />{String(row.shift)}</td><td className="p-3">{String(row.machine)}<br />{String(row.process)}</td><td className="p-3">{String(row.item)}<br />{String(row.cutting_size)}</td><td className="whitespace-nowrap p-3">{String(row.start_time)}–{String(row.end_time)}{row.overnight ? ' (+1 day)' : ''}<br />Idle: {String(row.idle_minutes)} min · Run: {String(row.running_minutes)} min</td><td className="p-3">{String(row.roll_number)}<br />{String(row.roll_weight_kg)}</td><td className="p-3"><strong>{String(row.output_kg)}</strong><details><summary>Measurements</summary>{row.output_weights_kg.join(', ')}</details></td><td className="p-3">{String(row.cartons)} cartons<br />{row.pieces_per_packet == null ? '—' : String(row.pieces_per_packet) + ' pcs / packet'}</td><td className="p-3">{row.temperature_c == null ? '—' : String(row.temperature_c) + ' °C'}</td><td className="p-3">{String(row.waste_kg)}<br />{String(row.waste_percent)}%</td><td className="max-w-xs whitespace-pre-wrap p-3">{String(row.operator)}<br />{String(row.remarks)}</td>
    </tr>)}</tbody></table>{!entries.length && <p className="p-5 text-slate-500">{loading ? 'Loading production records…' : error ? 'Records could not be loaded. Use Filter / Reload to retry.' : 'No production records for these filters.'}</p>}<p className="p-4 text-xs text-slate-500">Waste % = waste ÷ (output + waste) × 100. Roll input and output may span different reporting periods.</p></section>
  </div>;
}
