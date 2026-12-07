export type RecycledMaterialRate = { id: string; month: string; material: string; kgPerBag: string; pricePerKg: string; currency: string };

/** Prefer the selected size/currency; never choose arbitrarily between rates. */
export function findRecycledMaterialRate(rates: RecycledMaterialRate[], entry: { date: string; material: string; kgPerBag: string; currency: string }, allowSizeFallback = false): RecycledMaterialRate | undefined {
  let matches = rates.filter(rate => rate.month === entry.date.slice(0, 7) && rate.material === entry.material);
  const sizeMatches = matches.filter(rate => Number(rate.kgPerBag) === Number(entry.kgPerBag));
  if (sizeMatches.length) matches = sizeMatches;
  else if (!allowSizeFallback || matches.length !== 1) return undefined;
  const currencyMatches = matches.filter(rate => rate.currency === entry.currency);
  if (currencyMatches.length) matches = currencyMatches;
  else if (entry.currency) return undefined;
  return matches.length === 1 ? matches[0] : undefined;
}
