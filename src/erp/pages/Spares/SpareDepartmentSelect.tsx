import { useSharedEntry, useSharedEntryAccess } from '@erp/context/SharedEntriesContext';
import type { Department } from '@erp/types';
import { ENTRY_INPUT } from '@erp/components/ui/SearchSelect';

export function SpareDepartmentSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [departments] = useSharedEntry<Department[]>('master-departments', []);
  const access = useSharedEntryAccess('master-departments');
  const names = [...new Set(departments.map(d => d.name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return <label className="block text-sm">Department<select className={ENTRY_INPUT} disabled={!access.loaded} value={value} onChange={e => onChange(e.target.value)}><option value="">{access.loaded ? 'Select a department' : 'Loading departments…'}</option>{value && !names.includes(value) && <option value={value}>{value} (saved)</option>}{names.map(name => <option key={name} value={name}>{name}</option>)}</select>{access.loaded && !names.length && <span className="text-xs text-gray-500">Add departments in Masters → Departments.</span>}</label>;
}
