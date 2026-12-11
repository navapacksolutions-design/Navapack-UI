import { RawMaterialPrices } from './RawMaterialPrices';
import { ImportPurchases } from './ImportPurchases';

export function CostingPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-navy">Costing</h1>
      <h2 className="mt-6 text-xl font-semibold text-navy">RM Prices</h2>
      <RawMaterialPrices />
      <ImportPurchases />
    </div>
  );
}
