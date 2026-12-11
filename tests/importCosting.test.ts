import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateImportPrice, type ImportSettings } from '../src/erp/lib/importCosting';

const settings: ImportSettings = { exchangeRate: 4600, bagWeight: 25, iflPercent: 2.5, exciseUsdPerMT: 70, transportUsd: 3900, transportWeightKg: 25500, offloadingUgxPerBag: 200, bagPriceBasis: 'landed' };
const row = { id: 'sample', description: 'LLDPE 118WJ-SABIC', quantityMT: 24.75, usdPerMT: 1180 };
test('matches supplied import sample without rounding intermediate calculations', () => {
  const result = calculateImportPrice(row, settings);
  assert.equal(result.cfrUgxMT, 5428000);
  assert.equal(result.cfrUgxKg, 5428);
  assert.equal(result.ifl, 135.7);
  assert.equal(result.excise, 322);
  assert.equal(result.transport.toFixed(2), '703.53');
  assert.equal(result.offloading, 8);
  assert.equal(result.chargesKg.toFixed(2), '1169.23');
  assert.equal(result.netVatKg.toFixed(2), '6597.23');
  assert.equal(result.landedMT, result.netVatKg * 1000);
  assert.equal(result.bagUgx, result.netVatKg * 25);
  assert.equal(result.bagUsd, result.bagUgx / 4600);
});
test('uses configurable transport and bag weights and CFR bag basis', () => {
  const result = calculateImportPrice(row, { ...settings, bagWeight: 50, transportWeightKg: 24750, bagPriceBasis: 'cfr' });
  assert.equal(result.offloading, 4);
  assert.equal(result.transport, 3900 * 4600 / 24750);
  assert.equal(result.bagUgx, 5428 * 50);
  assert.equal(result.bagUsd, 59);
});
test('rejects zero denominators and invalid inputs', () => {
  for (const change of [{ exchangeRate: 0 }, { bagWeight: 0 }, { transportWeightKg: 0 }, { iflPercent: -1 }, { exchangeRate: Infinity }]) assert.throws(() => calculateImportPrice(row, { ...settings, ...change }));
  assert.throws(() => calculateImportPrice({ ...row, quantityMT: 0 }, settings));
});
