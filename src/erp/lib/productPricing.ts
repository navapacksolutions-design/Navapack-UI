import type { LevelId } from './productionLevels';
export type ProductMix = { id: string; product: string; colour: string; levelIds?: LevelId[]; lines: { id: string; item: string; kg: number; actualKg: number | null }[] };
export type ProductPriceLine = { id: string; item: string; priceKg: number; vatKg: number };
export type ProductPriceRecord = {
  id: string; mixId: string; lines: ProductPriceLine[];
  batchKg: number; wastePercent: number; printingKg: number; overheadKg: number; ohDeduction?: number; ledKg: number; salesVatPercent: number; margins: number[];
};
export function pricingMixWeights(mix: ProductMix) {
  if (!mix.lines.length || mix.lines.some(line => line.actualKg === null || !Number.isFinite(line.actualKg) || line.actualKg < 0)) throw new Error('Enter Actual Mixing kg for every material in Mixing first.');
  const actualTotal = mix.lines.reduce((sum, line) => sum + line.actualKg!, 0);
  if (!Number.isFinite(actualTotal) || actualTotal <= 0) throw new Error('Total Actual Mixing must be greater than zero.');
  return { actualTotal, lines: mix.lines.map(line => ({ ...line, kg: (line.actualKg! / actualTotal) * 100 })) };
}
export function calculateProductPrice(mix: ProductMix, record: ProductPriceRecord) {
  const inputs = [record.batchKg, record.wastePercent, record.printingKg, record.overheadKg, record.ledKg, record.salesVatPercent, ...record.margins];
  if (!mix.lines.length || record.batchKg !== 100 || !record.margins.length || inputs.some(value => !Number.isFinite(value) || value < 0)) throw new Error('Enter valid nonnegative costs; product pricing uses a 100 kg mix.');
  const weights = pricingMixWeights(mix);
  const lines = weights.lines.map(line => {
    const price = record.lines.find(item => item.id === line.id && item.item === line.item);
    if (!price || [line.kg, price.priceKg, price.vatKg].some(value => !Number.isFinite(value) || value < 0)) throw new Error('Enter price and VAT for every material in the current mix.');
    const inclusiveKg = price.priceKg + price.vatKg;
    return { ...line, ...price, inclusiveKg, total: line.kg * inclusiveKg };
  });
  const totalKg = lines.reduce((sum, line) => sum + line.kg, 0);
  const materialTotal = lines.reduce((sum, line) => sum + line.total, 0);
  const materialKg = materialTotal / record.batchKg;
  const wasteKg = materialKg * record.wastePercent / 100;
  const productionKg = materialKg + wasteKg + record.printingKg + record.overheadKg;
  const scenarios = record.margins.map(percent => {
    const margin = productionKg * percent / 100;
    const beforeVat = productionKg + margin;
    const vat = (beforeVat + record.ledKg) * record.salesVatPercent / 100;
    return { percent, margin, beforeVat, vat, sellingKg: beforeVat + record.ledKg + vat };
  });
  if ([totalKg, materialTotal, materialKg, wasteKg, productionKg, ...scenarios.flatMap(item => [item.margin, item.beforeVat, item.vat, item.sellingKg])].some(value => !Number.isFinite(value))) throw new Error('These values exceed calculation limits.');
  return { lines, totalKg, materialTotal, materialKg, wasteKg, productionKg, scenarios };
}
