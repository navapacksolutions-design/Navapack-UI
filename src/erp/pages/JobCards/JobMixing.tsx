import type { ProductMix } from '@erp/lib/productPricing';

export type CostingProductOption = { mix: ProductMix; version: number };
export type JobMixingSnapshot = CostingProductOption & { basis: 'kg' | 'actualKg'; outputKG: number; materialLinks: Record<string, string> };
export const costingProductName = (mix: ProductMix) => `${mix.product}${mix.colour ? ` - ${mix.colour}` : ''}`;

export function JobMixing({ mix, quantity, outputKG, basis }: { mix: ProductMix; quantity?: number; outputKG?: number; basis: 'kg' | 'actualKg' }) {
  const scale = quantity && outputKG && Number.isFinite(quantity / outputKG) ? quantity / outputKG : undefined;
  return <section className="space-y-2" aria-label="Product mixing"><h3 className="font-semibold">Product mixing · {costingProductName(mix)}</h3>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Material', 'Saved Kgs', 'Saved Actual Mixing (kg)', 'From saved mix for this job (kg)'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead>
      <tbody>{mix.lines.map(row => <tr key={row.id}><td className="p-2">{row.item}</td><td>{row.kg}</td><td>{row.actualKg ?? 'Not recorded'}</td><td>{scale !== undefined && row[basis] !== null ? (row[basis]! * scale).toLocaleString('en-IN', { maximumFractionDigits: 6 }) : 'Enter production quantity and batch output'}</td></tr>)}</tbody></table></div>
    <p className="text-xs text-gray-500">Production recipe: {basis === 'kg' ? 'saved Kgs' : 'saved Actual Mixing'}. Requirements scale by job output ÷ expected output from this mix.</p>
  </section>;
}
