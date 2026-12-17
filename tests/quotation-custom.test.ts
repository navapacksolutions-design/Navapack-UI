import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANY_DEFAULTS, createQuotation, blankQuotationLine, validateQuotation, validateQuotationSources, quotationTotals } from '../src/erp/lib/quotations';
import { calculateConfiguredLED } from '../src/erp/lib/led';
test('custom quotations support new items, VAT, LED and the requested terms', () => {
 const q = createQuotation(COMPANY_DEFAULTS, [], { id: 'test', name: 'Test', role: 'admin' } as any);
 assert.equal(q.terms.paymentTerms, 'Within 30 days from invoice date');
 assert.equal(q.terms.disclaimer, 'The final qty shall be +/- 10% than the ordered qty');
 assert.match(q.terms.priceValidity, /^14 days from the date of quotation/);
 q.customer = { ...q.customer, customerId: '1', name: 'Test customer' }; q.salesRepresentative = 'Test'; q.taxMode = 'exclusive';
 const led = { applies: true, eligibleWeightKG: 10, percentageBase: 'net-selling' as const, usdToUGX: 3700, fxDate: q.date, vatOnLED: true, conversion: { productId: '', originalQuantity: 10, originalUnit: 'kg', convertedKG: 10 } };
 q.lines = [{ ...blankQuotationLine(), type: 'custom', description: 'New custom bag', unit: 'kg', quantity: 10, unitPrice: 1000, manualPriceOverride: true, led, ledSnapshot: calculateConfiguredLED(led, 10000, undefined, 'UGX') }];
 validateQuotation(q); validateQuotationSources(q, [], []);
 assert.ok(quotationTotals(q).tax > 0); assert.ok(quotationTotals(q).led! > 0);
 q.lines[0].quantity = 20; assert.throws(() => quotationTotals(q), /weight source changed/);
});

test('VAT is fixed at 18% for new quotations and can be excluded for either product type', () => {
 for (const type of ['stock', 'custom'] as const) {
  const q = createQuotation({ ...COMPANY_DEFAULTS, taxRate: 7 }, [], { id: 'test', name: 'Test', role: 'admin' } as any);
  assert.equal(q.taxRate, 18);
  q.customer.customerType = 'B2C';
  q.taxMode = 'exclusive';
  q.lines = [{ ...blankQuotationLine(), type, description: 'Bag', unit: 'kg', quantity: 1, unitPrice: 100 }];
  assert.equal(quotationTotals(q).tax, 18);
  assert.equal(quotationTotals(q).total, 118);
  q.taxRate = 0;
  assert.equal(quotationTotals(q).tax, 0);
  assert.equal(quotationTotals(q).total, 100);
  q.taxMode = 'inclusive'; q.taxRate = 18; q.lines[0].unitPrice = 118;
  assert.equal(quotationTotals(q).tax, 18);
  assert.equal(quotationTotals(q).total, 118);
 }
});

test('submission validation identifies the missing sales representative', () => {
 const q = createQuotation(COMPANY_DEFAULTS, [], { id: 'test', name: 'Test', role: 'admin' } as any);
 q.customer = { ...q.customer, customerId: '1', name: 'Test customer' };
 q.lines = [{ ...blankQuotationLine(), productId: 'test-product', description: 'Bag', unit: 'kg', quantity: 1, unitPrice: 100 }];
 assert.throws(() => validateQuotation(q), /Enter the Sales representative in Document details/);
 q.salesRepresentative = 'Sabir';
 assert.doesNotThrow(() => validateQuotation(q));
});
