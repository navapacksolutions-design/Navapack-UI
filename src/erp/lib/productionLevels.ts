export const productionLevels = [
  { id: 'extruder', label: 'Extruder', initialRate: 1800 },
  { id: 'printing', label: 'Printing', initialRate: 500 },
  { id: 'slitting', label: 'Slitting', initialRate: 500 },
  { id: 'bagMaking', label: 'Bag Making', initialRate: 500 },
] as const;
export type LevelId = typeof productionLevels[number]['id'];
export type LevelRates = Record<LevelId, number>;
export function overheadAfterOH(total: number, deduction: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(deduction) || total < 0 || deduction < 0 || deduction > total) throw new Error('OH must be between zero and the selected production level total.');
  return total - deduction;
}
export function levelCost(ids: LevelId[], rates: LevelRates | null): number {
  if (!rates) throw new Error('Save production level rates in Mixing first.');
  if (new Set(ids).size !== ids.length || ids.some(id => !productionLevels.some(level => level.id === id) || !Number.isFinite(rates[id]) || rates[id] < 0)) throw new Error('Select valid production levels and rates.');
  const total = ids.reduce((sum, id) => sum + rates[id], 0);
  if (!Number.isFinite(total)) throw new Error('Production level total exceeds calculation limits.');
  return total;
}
