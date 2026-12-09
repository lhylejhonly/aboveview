import type { ShippingAddress } from './shipping-types';

export function validateShippingAddress(input: Partial<ShippingAddress>): ShippingAddress {
  const address = {
    region: String(input.region ?? '').trim(),
    province: String(input.province ?? '').trim(),
    city_municipality: String(input.city_municipality ?? '').trim(),
    barangay: String(input.barangay ?? '').trim(),
    postal_code: String(input.postal_code ?? '').trim(),
    address: String(input.address ?? '').trim(),
  };
  if (Object.values(address).some((value) => !value)) throw new Error('Complete delivery address is required.');
  if (!/^\d{4}$/.test(address.postal_code)) throw new Error('Enter a valid four-digit postal code.');
  if (address.address.length < 5 || address.address.length > 300) throw new Error('Enter a valid street address.');
  return address;
}
