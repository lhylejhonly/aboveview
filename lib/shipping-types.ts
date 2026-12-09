export type ShippingProvider = 'manual' | 'jnt';

export interface ShippingAddress {
  region: string;
  province: string;
  city_municipality: string;
  barangay: string;
  postal_code: string;
  address: string;
}

export interface ShippingQuoteResult {
  provider: ShippingProvider;
  amount: number;
  quoteReference: string;
  estimatedMinDays: number;
  estimatedMaxDays: number;
  deliveryZone: string;
  label: string;
}
