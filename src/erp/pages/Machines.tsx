import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { fetchMachines, saveMachine, deleteMachine, type InventoryMachine, type MachineRegister } from '@erp/lib/machinesApi';
import { inventoryError } from '@erp/lib/rawInventoryApi';
import { useSharedEntry, useSharedEntryAccess } from '@erp/context/SharedEntriesContext';
import type { Department } from '@erp/types';
import { SupportedProcessesEditor } from '@erp/pages/Masters/SupportedProcessesEditor';

const empty = (): Omit<InventoryMachine, 'id'> => ({ name: '', department: '', departmentId: '', type: '', processIds: [], active: true, notes: '' });
const inputs = [['name', 'Machine name / number', true], ['type', 'Machine type', false]] as const;
export function Machines() {
  const [departments] = useSharedEntry<Department[]>('master-departments', []);
  const departmentAccess = useSharedEntryAccess('master-departments');
  const departmentOptions = [...departments].sort((a, b) => a.name.localeCompare(b.name));
  const [data, setData] = useState<MachineRegister>({ machines: [], processes: [], canAdd: false, canEdit: false });
  const [form, setForm] = useState(empty), [editId, setEditId] = useState<string>();
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [showProcesses, setShowProcesses] = useState(false);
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
  async function remove(machine: InventoryMachine) {
    if (saving || !window.confirm(`Delete machine "${machine.name}"? This cannot be undone. Machines with production history must be marked inactive instead.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await deleteMachine(machine.id);
      if (editId === machine.id) { setEditId(undefined); setForm(empty()); }
      setNotice('Machine deleted.'); await load();
    } catch (cause) { setError(inventoryError(cause)); }
    finally { setSaving(false); }
  }
  const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900';
  return <div className="space-y-5 p-4 md:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Machines</h1><p className="mt-1 text-sm text-slate-600">Each machine belongs to a department and can be selected in daily production entries and job-card routing.</p></div><Link className="rounded-lg border px-4 py-2" to="/masters?section=departments">Manage departments</Link><Link className="rounded-lg border px-4 py-2" to="/machine-production">Production & Waste →</Link></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}{notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
    <button type="button" disabled={loading || saving} className="rounded-lg border px-4 py-2" onClick={() => void load()}>{loading ? 'Loading…' : 'Reload machines'}</button>
    {(editId ? data.canEdit : data.canAdd) && <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-lg font-semibold">{editId ? 'Edit machine' : 'Add machine'}</h2><fieldset disabled={saving} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><label className="text-sm">Department *<select required disabled={!departmentAccess.loaded} className={input} value={form.departmentId ?? ''} onChange={e => { const department = departments.find(d => d.id === e.target.value); setForm({ ...form, departmentId: e.target.value, department: department?.name ?? '' }); }}><option value="">{departmentAccess.loaded ? 'Select a department' : 'Loading departments…'}</option>{departmentOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>{editId && !form.departmentId && form.department && <span className="text-slate-500">Previously saved: {form.department}. Select its department to link this machine.</span>}{departmentAccess.loaded && !departmentOptions.length && <span className="text-amber-800">Ask an administrator to add departments in Masters → Departments.</span>}</label>{inputs.map(([key, label, required]) => <label key={key} className="text-sm">{label}{required ? ' *' : ''}<input required={required} maxLength={key === 'type' ? 100 : 150} className={input} value={form[key] ?? ''} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}</div>
      <label className="block text-sm">Supported processes (optional)<select multiple className={input} value={form.processIds} onChange={e => setForm({ ...form, processIds: Array.from(e.target.selectedOptions, o => o.value) })}>{data.processes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="text-slate-500">Choose processes if needed. Hold Ctrl / Command to select multiple processes.</span></label>
      {!data.processes.length && <p className="text-sm text-amber-800">You can add optional processes in <Link className="underline" to="/production-processes">Configuration → Processes & Machines</Link>.</p>}
      {(data.canAddProcess || data.canEditProcess) && <button type="button" className="rounded-lg border px-4 py-2" onClick={() => setShowProcesses(true)}>Add / edit supported processes</button>}
      <label className="block text-sm">Notes<textarea maxLength={5000} className={input} value={form.notes ?? ''} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> Active — available for new production entries</label>
      <div className="flex gap-3"><button className="rounded-lg bg-blue-700 px-5 py-2 text-white">{saving ? 'Saving…' : editId ? 'Save changes' : 'Add machine'}</button>{editId && <button type="button" className="rounded-lg border px-4 py-2" onClick={() => { setEditId(undefined); setForm(empty()); }}>Cancel</button>}</div>
    </fieldset></form>}
    {showProcesses && <SupportedProcessesEditor processes={data.processes} canAdd={!!data.canAddProcess} canEdit={!!data.canEditProcess} onClose={() => setShowProcesses(false)} onSaved={async (process, added) => { await load(); if (added) setForm(current => ({ ...current, processIds: [...new Set([...current.processIds, process.id])] })); }} />}
    <section className="overflow-x-auto rounded-xl border bg-white"><h2 className="p-4 text-lg font-semibold">Machine register</h2><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Machine', 'Department / type', 'Processes', 'Status', 'Actions'].map((s, i) => <th className="p-3" key={i}>{s}</th>)}</tr></thead><tbody>{data.machines.map(m => <tr className="border-t" key={m.id}><td className="p-3 font-medium">{m.name}<p className="max-w-xs whitespace-pre-wrap text-xs font-normal text-slate-500">{m.notes}</p></td><td className="p-3">{m.department}<br />{m.type}</td><td className="p-3">{(m.processIds ?? []).map(id => data.processes.find(p => p.id === id)?.name ?? id).join(', ')}</td><td className="p-3">{m.active ? 'Active' : 'Inactive'}</td><td className="p-3">{data.canEdit && <button disabled={saving} className="rounded border px-3 py-1" onClick={() => { setEditId(m.id); setForm({ ...empty(), ...m }); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>}{data.canDelete && <button type="button" disabled={saving} className="ml-2 rounded border border-red-300 px-3 py-1 text-red-700" onClick={() => void remove(m)}>Delete</button>}</td></tr>)}</tbody></table>{!data.machines.length && <p className="p-4 text-slate-500">{loading ? 'Loading machines…' : error ? 'Unable to load machines. Try Reload machines.' : 'No machines registered yet.'}</p>}</section>
  </div>;
}
