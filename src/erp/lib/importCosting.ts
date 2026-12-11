export type ImportSettings = {
  exchangeRate: number;
  bagWeight: number;
  iflPercent: number;
  exciseUsdPerMT: number;
  transportUsd: number;
  transportWeightKg: number;
  offloadingUgxPerBag: number;
  bagPriceBasis: 'landed' | 'cfr';
};
export type ImportPrice = { id: string; description: string; quantityMT: number; usdPerMT: number };

export function calculateImportPrice(row: ImportPrice, settings: ImportSettings) {
  const inputs = [row.quantityMT, row.usdPerMT, settings.exchangeRate, settings.bagWeight, settings.iflPercent, settings.exciseUsdPerMT, settings.transportUsd, settings.transportWeightKg, settings.offloadingUgxPerBag];
  if (inputs.some(value => !Number.isFinite(value) || value < 0) || row.quantityMT <= 0 || settings.exchangeRate <= 0 || settings.bagWeight <= 0 || settings.transportWeightKg <= 0) throw new Error('Enter valid prices and positive quantities, exchange rate and weights.');
  const cfrUgxMT = row.usdPerMT * settings.exchangeRate;
  const cfrUgxKg = cfrUgxMT / 1000;
  const ifl = cfrUgxKg * settings.iflPercent / 100;
  const excise = settings.exciseUsdPerMT * settings.exchangeRate / 1000;
  const transport = settings.transportUsd * settings.exchangeRate / settings.transportWeightKg;
  const quantityKg = row.quantityMT * 1000;
  const offloading = (quantityKg / settings.bagWeight * settings.offloadingUgxPerBag) / quantityKg;
  const chargesKg = ifl + excise + transport + offloading;
  const netVatKg = cfrUgxKg + chargesKg;
  const landedMT = netVatKg * 1000;
  const bagUgx = (settings.bagPriceBasis === 'cfr' ? cfrUgxKg : netVatKg) * settings.bagWeight;
  const bagUsd = bagUgx / settings.exchangeRate;
  const result = { cfrUgxMT, cfrUgxKg, ifl, excise, transport, offloading, chargesKg, landedMT, bagUsd, bagUgx, netVatKg };
  if (Object.values(result).some(value => !Number.isFinite(value))) throw new Error('These values exceed the calculation limits.');
  return result;
}
