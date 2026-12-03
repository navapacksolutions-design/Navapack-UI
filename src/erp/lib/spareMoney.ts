/** Format API decimal strings without losing precision through Number conversion. */
export function formatSpareMoney(value: string | null | undefined): string {
  if (value == null || value.trim() === '') return 'Unknown';
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return 'Unknown';
  const fraction = match[3] ?? '';
  const cents = BigInt(match[2]) * 100n + BigInt(fraction.slice(0, 2).padEnd(2, '0')) + (fraction.length > 2 && fraction[2] >= '5' ? 1n : 0n);
  const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${match[1] === '-' && cents !== 0n ? '-' : ''}${whole}.${(cents % 100n).toString().padStart(2, '0')}`;
}

/** Multiply stock and unit price as exact decimals before formatting. */
export function spareTotalPrice(quantity: string | null | undefined, price: string | null | undefined): string {
  const parse = (value: string | null | undefined) => {
    const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value?.trim() ?? '');
    if (!match) return null;
    return { units: BigInt((match[1] === '-' ? '-' : '') + match[2] + (match[3] ?? '')), scale: (match[3] ?? '').length };
  };
  const q = parse(quantity), p = parse(price);
  if (!q || !p) return 'Unknown';
  const product = q.units * p.units, scale = q.scale + p.scale;
  const digits = (product < 0n ? -product : product).toString().padStart(scale + 1, '0');
  return formatSpareMoney((product < 0n ? '-' : '') + (scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits));
}
