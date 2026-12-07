import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRecycledMaterialRate } from '../src/erp/lib/recycledMaterialRates';

const rate = { id: '40', month: '2026-07', material: 'HDPE White', kgPerBag: '40', pricePerKg: '3200', currency: 'UGX' };
const small = { ...rate, id: '25', kgPerBag: '25', pricePerKg: '3500' };
const entry = { date: '2026-07-10', material: rate.material, kgPerBag: '40', currency: '' };

test('selects the monthly material rate and correct bag size', () => {
  assert.equal(findRecycledMaterialRate([rate, small], entry), rate);
  assert.equal(findRecycledMaterialRate([rate, small], { ...entry, kgPerBag: '25.000' }), small);
  assert.equal(findRecycledMaterialRate([small], entry, true), small);
  assert.equal(findRecycledMaterialRate([small], entry), undefined);
});

test('missing or ambiguous rates never reuse an unrelated price', () => {
  assert.equal(findRecycledMaterialRate([rate], { ...entry, material: 'Tank' }), undefined);
  assert.equal(findRecycledMaterialRate([rate], { ...entry, date: '2026-08-01' }), undefined);
  assert.equal(findRecycledMaterialRate([rate], { ...entry, kgPerBag: '10' }), undefined);
  const usd = { ...rate, id: 'usd', currency: 'USD', pricePerKg: '1' };
  assert.equal(findRecycledMaterialRate([rate, usd], entry), undefined);
  assert.equal(findRecycledMaterialRate([rate, usd], { ...entry, currency: 'USD' }), usd);
  assert.equal(findRecycledMaterialRate([rate], { ...entry, currency: 'USD' }), undefined);
  const zero = { ...rate, pricePerKg: '0' };
  assert.equal(findRecycledMaterialRate([zero], entry), zero);
});
