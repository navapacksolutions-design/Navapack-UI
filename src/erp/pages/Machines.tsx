import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { fetchMachines, saveMachine, type InventoryMachine, type MachineRegister } from '@erp/lib/machinesApi';
import { inventoryError } from '@erp/lib/rawInventoryApi';

const empty = (): Omit<InventoryMachine, 'id'> => ({ name: '', department: '', type: '', processIds: [], active: true, manufacturer: '', model_number: '', serial_number: '', location: '', notes: '' });
const inputs = [['name', 'Machine name / number', true], ['department', 'Department', true], ['type', 'Machine type', true], ['manufacturer', 'Manufacturer', false], ['model_number', 'Model number', false], ['serial_number', 'Serial number', false], ['location', 'Location', false]] as const;
export function Machines() {
  const [data, setData] = useState<MachineRegister>({ machines: [], processes: [], canAdd: false, canEdit: false });
  const [form, setForm] = useState(empty), [editId, setEditId] = useState<string>();
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function load() {
    setLoading(true); setError('');
    try { setData(await fetchMachines()); }
    catch (e) { setError(inventoryError(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (saving) return;
    setSaving(true); setError(''); setNotice('');
    try { await saveMachine(form, editId); setNotice(editId ? 'Machine updated.' : 'Machine saved. It is now available in new production entries.'); setForm(empty()); setEditId(undefined); await load(); }
    catch (cause) { setError(inventoryError(cause)); }
    finally { setSaving(false); }
  }
  const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900';
  return <div className="space-y-5 p-4 md:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Machines</h1><p className="mt-1 text-sm text-slate-600">Register machines for daily production entries and job-card routing.</p></div><Link className="rounded-lg border px-4 py-2" to="/machine-production">Production & Waste →</Link></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}{notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
    <button type="button" disabled={loading || saving} className="rounded-lg border px-4 py-2" onClick={() => void load()}>{loading ? 'Loading…' : 'Reload machines'}</button>
    {(editId ? data.canEdit : data.canAdd) && <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-lg font-semibold">{editId ? 'Edit machine' : 'Add machine'}</h2><fieldset disabled={saving} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{inputs.map(([key, label, required]) => <label key={key} className="text-sm">{label}{required ? ' *' : ''}<input required={required} maxLength={['model_number', 'serial_number', 'type'].includes(key) ? 100 : 150} className={input} value={form[key] ?? ''} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}</div>
      <label className="block text-sm">Supported processes *<select multiple required className={input} value={form.processIds} onChange={e => setForm({ ...form, processIds: Array.from(e.target.selectedOptions, o => o.value) })}>{data.processes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="text-slate-500">Select one or more. Hold Ctrl / Command to choose multiple processes.</span></label>
      {!data.processes.length && <p className="text-sm text-amber-800">Create a process in <Link className="underline" to="/production-processes">Configuration → Processes & Machines</Link> first.</p>}
      <label className="block text-sm">Notes<textarea maxLength={5000} className={input} value={form.notes ?? ''} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> Active — available for new production entries</label>
      <div className="flex gap-3"><button disabled={!data.processes.length} className="rounded-lg bg-blue-700 px-5 py-2 text-white">{saving ? 'Saving…' : editId ? 'Save changes' : 'Add machine'}</button>{editId && <button type="button" className="rounded-lg border px-4 py-2" onClick={() => { setEditId(undefined); setForm(empty()); }}>Cancel</button>}</div>
    </fieldset></form>}
    <section className="overflow-x-auto rounded-xl border bg-white"><h2 className="p-4 text-lg font-semibold">Machine register</h2><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Machine', 'Department / type', 'Processes', 'Manufacturer / model', 'Serial / location', 'Status', ''].map((s, i) => <th className="p-3" key={i}>{s}</th>)}</tr></thead><tbody>{data.machines.map(m => <tr className="border-t" key={m.id}><td className="p-3 font-medium">{m.name}<p className="max-w-xs whitespace-pre-wrap text-xs font-normal text-slate-500">{m.notes}</p></td><td className="p-3">{m.department}<br />{m.type}</td><td className="p-3">{(m.processIds ?? []).map(id => data.processes.find(p => p.id === id)?.name ?? id).join(', ')}</td><td className="p-3">{m.manufacturer || '—'}<br />{m.model_number}</td><td className="p-3">{m.serial_number || '—'}<br />{m.location}</td><td className="p-3">{m.active ? 'Active' : 'Inactive'}</td><td className="p-3">{data.canEdit && <button disabled={saving} className="rounded border px-3 py-1" onClick={() => { setEditId(m.id); setForm({ ...empty(), ...m }); setNotice(''); }}>Edit</button>}</td></tr>)}</tbody></table>{!data.machines.length && <p className="p-4 text-slate-500">{loading ? 'Loading machines…' : error ? 'Unable to load machines. Try Reload machines.' : 'No machines registered yet.'}</p>}</section>
  </div>;
}
