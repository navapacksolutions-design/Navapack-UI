/** Bag movements are posted as kilograms, retaining the entered packaging. */
export function rawBagKilograms(bags: string, kgPerBag: string): number | null {
  if (!/^\d+$/.test(bags) || !/^\d+(?:\.\d{1,6})?$/.test(kgPerBag)) return null;
  const count = Number(bags);
  if (!Number.isSafeInteger(count) || count < 1 || count > 2147483647) return null;
  const [whole, fraction = ''] = kgPerBag.split('.');
  const weight = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
  const total = BigInt(count) * weight;
  if (weight <= 0n || total > 99999999999999999999n) return null;
  return Number((total / 1000000n).toString() + '.' + (total % 1000000n).toString().padStart(6, '0'));
}
