import { useState, type FormEvent } from 'react';
import { Card } from '@erp/components/ui/Card';
import { useSharedEntry, useSharedEntryAccess, useConfirmSharedSave } from '@erp/context/SharedEntriesContext';
import { productionLevels, levelCost, type LevelRates, type LevelId } from '@erp/lib/productionLevels';

export function ProductionLevelSettings() {
  const [rates, setRates] = useSharedEntry<LevelRates | null>('production-level-rates', null);
  const access = useSharedEntryAccess('production-level-rates');
  const confirmSave = useConfirmSharedSave();
  const [draft, setDraft] = useState<Partial<Record<LevelId, string>> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault(); setError(''); setSaved(false);
    try {
      const next = Object.fromEntries(productionLevels.map(level => {
        const value = draft?.[level.id] ?? String(rates?.[level.id] ?? level.initialRate);
        if (!value.trim()) throw new Error('Enter a rate for every production level.');
        return [level.id, Number(value)];
      })) as LevelRates;
      levelCost(productionLevels.map(level => level.id), next);
      setSaving(true); setRates(next); await confirmSave(); setDraft(null); setSaved(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save level rates.'); }
    finally { setSaving(false); }
  }
  return <Card><h3 className="text-lg font-semibold text-navy">Production level rates</h3>
    <p className="mt-1 text-sm text-gray-500">Save these fixed rates once, then select the levels used by each product. Editing rates updates costs for all products using them. Rates are UGX/kg.</p>
    {!rates && <p className="mt-2 text-sm text-gray-500">Example rates below must be saved before use.</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {saved && <p role="status" className="mt-2 text-sm text-green-700">Production level rates saved.</p>}
    <form onSubmit={save} className="mt-3"><fieldset disabled={!access.writable || saving} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {productionLevels.map(level => <label key={level.id} className="text-sm">{level.label} (UGX/kg)<input required type="number" min="0" step="any" className="mt-1 block w-full rounded-card border border-gray-200 px-3 py-2 text-sm" value={draft?.[level.id] ?? String(rates?.[level.id] ?? level.initialRate)} onChange={e => { setDraft(current => ({ ...current, [level.id]: e.target.value })); setSaved(false); }} /></label>)}
      <button type="submit" className="rounded-card bg-navy px-4 py-2 text-sm text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save level rates'}</button>
    </fieldset></form>
  </Card>;
}
