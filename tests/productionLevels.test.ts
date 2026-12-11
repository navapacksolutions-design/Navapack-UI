import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelCost, overheadAfterOH } from '../src/erp/lib/productionLevels';
import { calculateProductPrice, type ProductMix, type ProductPriceRecord } from '../src/erp/lib/productPricing';
const rates = { extruder: 1800, printing: 500, slitting: 500, bagMaking: 500 };
test('OH reduces selected overheads and flows into production cost', () => {
  const overhead = overheadAfterOH(levelCost(['extruder', 'printing', 'bagMaking'], rates), 100);
  assert.equal(overhead, 2700);
  assert.equal(overheadAfterOH(2800, 0), 2800);
  assert.equal(overheadAfterOH(2800, 2800), 0);
  assert.throws(() => overheadAfterOH(2800, 2801));
  assert.throws(() => overheadAfterOH(2800, -1));
  assert.throws(() => overheadAfterOH(2800, NaN));
});
test('different products select independent levels and use current saved rates', () => {
  assert.equal(levelCost(['extruder', 'bagMaking'], rates), 2300);
  assert.equal(levelCost(['extruder', 'printing', 'slitting', 'bagMaking'], rates), 3300);
  assert.equal(levelCost(['extruder', 'bagMaking'], { ...rates, extruder: 2000 }), 2500);
});
test('printing level is included once in production costs', () => {
  const mix: ProductMix = { id: 'm', product: 'Bag', colour: '', levelIds: ['extruder', 'printing'], lines: [{ id: 'a', item: 'Material', kg: 100, actualKg: 100 }] };
  const record: ProductPriceRecord = { id: 'p', mixId: 'm', lines: [{ id: 'a', item: 'Material', priceKg: 3000, vatKg: 0 }], batchKg: 100, wastePercent: 0, printingKg: 0, overheadKg: levelCost(mix.levelIds!, rates), ledKg: 0, salesVatPercent: 0, margins: [0] };
  assert.equal(calculateProductPrice(mix, record).productionKg, 5300);
});
test('rejects unsaved, negative and duplicate levels', () => {
  assert.throws(() => levelCost(['extruder'], null));
  assert.throws(() => levelCost(['extruder'], { ...rates, extruder: -1 }));
  assert.throws(() => levelCost(['extruder', 'extruder'], rates));
});
