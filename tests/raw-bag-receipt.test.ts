import assert from 'node:assert/strict';
import test from 'node:test';
import { rawBagKilograms } from '../src/erp/lib/rawBagReceipt';

test('bag count and entered bag weight produce the kg receipt quantity', () => {
  assert.equal(rawBagKilograms('10', '25'), 250);
  assert.equal(rawBagKilograms('3', '12.125'), 36.375);
  assert.equal(rawBagKilograms('3', '0.1'), 0.3);
  assert.equal(rawBagKilograms('1', '0.000001'), 0.000001);
});
test('invalid, fractional bag counts and invalid weights cannot post', () => {
  for (const [bags, weight] of [['', '25'], ['0', '25'], ['1.5', '25'], ['2', '0'], ['2', '-25'], ['2', 'NaN'], ['2', '0.0000001'], ['2147483648', '25'], ['2147483647', '99999999999999']]) {
    assert.equal(rawBagKilograms(bags, weight), null);
  }
});
