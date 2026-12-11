import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pricingMixWeights, calculateProductPrice, type ProductMix, type ProductPriceRecord } from '../src/erp/lib/productPricing';

const mix: ProductMix = { id: 'mix1', product: 'Carrier Bag', colour: 'Black', lines: [{ id: 'a', item: 'Material', kg: 100, actualKg: 115.5 }] };
const record: ProductPriceRecord = { id: 'p1', mixId: 'mix1', lines: [{ id: 'a', item: 'Material', priceKg: 3322.1806, vatKg: 0 }], batchKg: 100, wastePercent: 12, printingKg: 0, overheadKg: 2700, ledKg: 322, salesVatPercent: 18, margins: [5, 7, 8, 10, 12, 15, 17, 20] };
test('reproduces screenshot production and selling prices from material total', () => {
  const result = calculateProductPrice(mix, record);
  assert.equal(result.materialTotal.toFixed(2), '332218.06');
  assert.equal(result.materialKg.toFixed(2), '3322.18');
  assert.equal(result.wasteKg.toFixed(2), '398.66');
  assert.equal(result.productionKg.toFixed(2), '6420.84');
  assert.equal(result.scenarios[0].margin.toFixed(2), '321.04');
  assert.equal(result.scenarios[0].beforeVat.toFixed(2), '6741.88');
  assert.equal(result.scenarios[0].vat.toFixed(2), '1271.50');
  assert.deepEqual(result.scenarios.map(item => item.sellingKg.toFixed(2)), ['8335.38', '8486.92', '8562.68', '8714.21', '8865.75', '9093.04', '9244.57', '9471.87']);
});
test('adds VAT per kg before multiplying by mixing quantity', () => {
  const result = calculateProductPrice(mix, { ...record, lines: [{ id: 'a', item: 'Material', priceKg: 3000, vatKg: 540 }], printingKg: 825 });
  assert.equal(result.lines[0].inclusiveKg, 3540);
  assert.equal(result.lines[0].total, 354000);
  assert.equal(result.productionKg, 3540 + 424.8 + 825 + 2700);
});
test('requires prices for current mix and rejects invalid costs', () => {
  assert.throws(() => calculateProductPrice({ ...mix, lines: [{ ...mix.lines[0], item: 'Different material' }] }, record));
  assert.throws(() => calculateProductPrice(mix, { ...record, lines: [] }));
  assert.throws(() => calculateProductPrice(mix, { ...record, batchKg: 0 }));
  assert.throws(() => calculateProductPrice(mix, { ...record, overheadKg: -1 }));
  assert.throws(() => calculateProductPrice(mix, { ...record, ledKg: Infinity }));
});
test('normalizes actual mixing to 100 kg and uses unrounded weights for costing', () => {
  const actual = [45, 30, 10, 15, 10, 4, 1.5];
  const sample: ProductMix = { ...mix, lines: actual.map((actualKg, index) => ({ id: String(index), item: `Item ${index}`, kg: 999, actualKg })) };
  const weights = pricingMixWeights(sample);
  assert.equal(weights.actualTotal, 115.5);
  assert.equal(weights.lines[0].kg.toFixed(2), '38.96');
  assert.equal(weights.lines[1].kg.toFixed(2), '25.97');
  assert.ok(Math.abs(weights.lines.reduce((sum, line) => sum + line.kg, 0) - 100) < 1e-10);
  const prices = { ...record, lines: sample.lines.map(line => ({ id: line.id, item: line.item, priceKg: 3000, vatKg: 0 })) };
  const result = calculateProductPrice(sample, prices);
  assert.equal(result.lines[0].total, (45 / 115.5) * 100 * 3000);
  assert.ok(Math.abs(result.materialKg - 3000) < 1e-10);
  assert.throws(() => calculateProductPrice(sample, { ...prices, batchKg: 115.5 }));
});
test('requires complete actual mixing and a positive actual total', () => {
  for (const actualKg of [null, -1, Infinity, 0]) assert.throws(() => pricingMixWeights({ ...mix, lines: [{ ...mix.lines[0], actualKg }] }));
});
