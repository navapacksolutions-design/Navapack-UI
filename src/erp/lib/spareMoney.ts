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
