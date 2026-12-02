import assert from 'node:assert/strict';
import test from 'node:test';
import { formatSpareMoney } from '../src/erp/lib/spareMoney';

test('spare money uses comma groups and two decimals', () => {
  assert.equal(formatSpareMoney('10000'), '10,000.00');
  assert.equal(formatSpareMoney('1234567.8'), '1,234,567.80');
  assert.equal(formatSpareMoney('9999.995'), '10,000.00');
  assert.equal(formatSpareMoney('9007199254740993.01'), '9,007,199,254,740,993.01');
});
test('zero, unknown and negative values keep their meaning', () => {
  assert.equal(formatSpareMoney('0.000000'), '0.00');
  assert.equal(formatSpareMoney(null), 'Unknown');
  assert.equal(formatSpareMoney(''), 'Unknown');
  assert.equal(formatSpareMoney('-10000.5'), '-10,000.50');
});
