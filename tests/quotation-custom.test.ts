import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANY_DEFAULTS, createQuotation, blankQuotationLine, validateQuotation, validateQuotationSources, quotationTotals } from '../src/erp/lib/quotations';
import { calculateConfiguredLED } from '../src/erp/lib/led';
test('custom quotations support new items, VAT, LED and the requested terms', () => {
 const q = createQuotation(COMPANY_DEFAULTS, [], { id: 'test', name: 'Test', role: 'admin' } as any);
 assert.equal(q.terms.paymentTerms, 'Within 30 days from invoice date');
 assert.equal(q.terms.quantityTolerance, 10);
 assert.match(q.terms.priceValidity, /^14 days from the date of quotation/);
 q.customer = { ...q.customer, customerId: '1', name: 'Test customer' }; q.salesRepresentative = 'Test'; q.taxMode = 'exclusive';
 const led = { applies: true, eligibleWeightKG: 10, percentageBase: 'net-selling' as const, usdToUGX: 3700, fxDate: q.date, vatOnLED: true, conversion: { productId: '', originalQuantity: 10, originalUnit: 'kg', convertedKG: 10 } };
 q.lines = [{ ...blankQuotationLine(), type: 'custom', description: 'New custom bag', unit: 'kg', quantity: 10, unitPrice: 1000, manualPriceOverride: true, led, ledSnapshot: calculateConfiguredLED(led, 10000, undefined, 'UGX') }];
 validateQuotation(q); validateQuotationSources(q, [], []);
 assert.ok(quotationTotals(q).tax > 0); assert.ok(quotationTotals(q).led! > 0);
 q.lines[0].quantity = 20; assert.throws(() => quotationTotals(q), /weight source changed/);
});
