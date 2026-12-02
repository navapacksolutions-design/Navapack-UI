import { useState, type FormEvent } from 'react';
import { useModels } from '@erp/context/ModelsContext';
import { useSharedEntry } from '@erp/context/SharedEntriesContext';
import type { Department, JobProductionStage } from '@erp/types';
import { newRoutingStage } from '@erp/pages/JobCards/RoutingFields';
import { inventoryError } from '@erp/lib/rawInventoryApi';

export function SupportedProcessesEditor({ processes, canAdd, canEdit, onSaved, onClose }: {
  processes: JobProductionStage[]; canAdd: boolean; canEdit: boolean;
  onSaved: (process: JobProductionStage, added: boolean) => void | Promise<void>; onClose: () => void;
}) {
  const { saveProcess, updateProcess } = useModels();
  const [departments] = useSharedEntry<Department[]>('master-departments', []);
  const [selected, setSelected] = useState(''), [draft, setDraft] = useState(newRoutingStage);
  const [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900';
  async function submit(event: FormEvent) {
    event.preventDefault(); if (saving || (selected ? !canEdit : !canAdd)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = selected ? await updateProcess(draft) : await saveProcess(draft);
      await onSaved(saved, !selected);
      setSelected(saved.id); setDraft(saved); setNotice('Process saved. Machine selections keep the same process links.');
    } catch (cause) { setError(cause instanceof Error && !(cause as { response?: unknown }).response ? cause.message : inventoryError(cause)); }
    finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Manage supported processes"><section className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
    <div className="flex justify-between gap-3"><h2 className="text-xl font-semibold">Supported processes</h2><button type="button" disabled={saving} onClick={onClose} className="rounded-lg border px-3 py-1">Close</button></div>
    <p className="text-sm text-slate-500">Add a process or edit an existing one. Saved changes update the process list used by machines and job-card routing.</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status" className="text-green-800">{notice}</p>}
    <form onSubmit={submit}><fieldset disabled={saving} className="space-y-4">
      <label className="block text-sm">Process to edit<select className={input} value={selected} onChange={e => { const process = processes.find(p => p.id === e.target.value); setSelected(e.target.value); setDraft(process ? { ...newRoutingStage(), ...process } : newRoutingStage()); setNotice(''); setError(''); }}><option value="">{canAdd ? 'Add a new process' : 'Select a process to edit'}</option>{processes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="block text-sm">Process name *<input required maxLength={150} className={input} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      <label className="block text-sm">Department *<select required className={input} value={draft.department} onChange={e => setDraft({ ...draft, department: e.target.value })}><option value="">Select a department</option>{draft.department && !departments.some(d => d.name === draft.department) && <option value={draft.department}>{draft.department} (saved)</option>}{departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}</select></label>
      <div className="grid gap-3 sm:grid-cols-3">{([['inputUnit', 'Input unit'], ['outputUnit', 'Output unit'], ['wasteUnit', 'Waste unit']] as const).map(([key, label]) => <label className="text-sm" key={key}>{label} (optional)<input maxLength={30} className={input} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>)}</div>
      <label className="block text-sm">Instructions<textarea className={input} value={draft.instructions ?? ''} onChange={e => setDraft({ ...draft, instructions: e.target.value })} /></label>
      <button disabled={selected ? !canEdit : !canAdd} className="rounded-lg bg-blue-700 px-5 py-2 text-white">{saving ? 'Saving…' : selected ? 'Save process changes' : 'Add process'}</button>
    </fieldset></form>
  </section></div>;
}
