import type { ShippingAddress, ShippingQuoteResult } from './shipping-types';

const normalize = (value: string | null | undefined) => (value ?? '').trim().toLowerCase();

export function resolveManualRate(rates: Array<Record<string, unknown>>, address: ShippingAddress): ShippingQuoteResult | null {
  const destination = {
    region: normalize(address.region),
    province: normalize(address.province),
    city_municipality: normalize(address.city_municipality),
    barangay: normalize(address.barangay),
  };
  const matches = rates
    .filter((rate) => rate.is_active !== false)
    .map((rate) => {
      const region = normalize(String(rate.region ?? ''));
      const province = normalize(String(rate.province ?? ''));
      const city = normalize(String(rate.city_municipality ?? ''));
      const barangay = normalize(String(rate.barangay ?? ''));
      const exact = (field: string, value: string) => !field || field === value;
      if (!exact(region, destination.region) || !exact(province, destination.province) || !exact(city, destination.city_municipality) || !exact(barangay, destination.barangay)) return null;
      const specificity = (barangay ? 8 : 0) + (city ? 4 : 0) + (province ? 2 : 0) + (region ? 1 : 0);
      return { rate, specificity };
    })
    .filter((match): match is { rate: Record<string, unknown>; specificity: number } => Boolean(match))
    .sort((a, b) => b.specificity - a.specificity);
  const selected = matches[0]?.rate;
  if (!selected) return null;
  return {
    provider: 'manual',
    amount: Number(selected.shipping_fee),
    quoteReference: '',
    estimatedMinDays: Number(selected.estimated_min_days),
    estimatedMaxDays: Number(selected.estimated_max_days),
    deliveryZone: String(selected.delivery_zone ?? ''),
    label: 'Standard Delivery',
  };
}
