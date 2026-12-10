'use client';

import { useEffect, useState } from 'react';

type Option = { code: string; name: string };
export interface PhilippineAddressValue {
  region: string;
  province: string;
  city_municipality: string;
  barangay: string;
}

type Props = { value: PhilippineAddressValue; onChange: (value: PhilippineAddressValue) => void; labelClass: string; inputClass: string; postalCode?: string; onPostalCodeChange?: (value: string) => void };

const load = async (level: string, parent?: string): Promise<Option[]> => {
  const query = new URLSearchParams({ level });
  if (parent) query.set('parent', parent);
  const response = await fetch(`/api/locations?${query}`);
  if (!response.ok) throw new Error('Unable to load locations.');
  return response.json() as Promise<Option[]>;
};

export function PhilippineAddressFields({ value, onChange, labelClass, inputClass, postalCode, onPostalCodeChange }: Props) {
  const [regions, setRegions] = useState<Option[]>([]);
  const [provinces, setProvinces] = useState<Option[]>([]);
  const [cities, setCities] = useState<Option[]>([]);
  const [barangays, setBarangays] = useState<Option[]>([]);
  const [regionCode, setRegionCode] = useState('');
  const [provinceCode, setProvinceCode] = useState('');
  const [cityCode, setCityCode] = useState('');
  const [loading, setLoading] = useState('');
  const [postalCodes, setPostalCodes] = useState<Option[]>([]);

  useEffect(() => { void load('regions').then(setRegions).catch(() => setLoading('Unable to load regions.')); }, []);
  useEffect(() => {
    if (!value.region || !regions.length) return;
    const selected = regions.find((item) => item.name.toLowerCase() === value.region.toLowerCase());
    if (!selected) return;
    setRegionCode(selected.code);
    setLoading('');
    void load('provinces', selected.code).then(setProvinces).catch(() => setLoading('Unable to load provinces.'));
  }, [regions, value.region]);
  useEffect(() => {
    if (!regionCode || !provinces.length) return;
    const selected = provinces.find((item) => item.name.toLowerCase() === value.province.toLowerCase());
    if (selected) setProvinceCode(selected.code);
    else if (!value.province) setProvinceCode('');
  }, [provinces, regionCode, value.province]);
  useEffect(() => {
    if (!regionCode) return;
    const parent = provinceCode ? load('cities', provinceCode) : load('cities-by-region', regionCode);
    void parent.then(setCities).catch(() => setLoading('Unable to load cities and municipalities.'));
  }, [regionCode, provinceCode]);
  useEffect(() => {
    if (!cities.length || !value.city_municipality) return;
    const selected = cities.find((item) => item.name.toLowerCase() === value.city_municipality.toLowerCase());
    if (!selected) return;
    setCityCode(selected.code);
    void load('barangays', selected.code).then(setBarangays).catch(() => setLoading('Unable to load barangays.'));
    void load('postal', selected.code).then(setPostalCodes).catch(() => setPostalCodes([]));
  }, [cities, value.city_municipality]);

  const select = (label: string, current: string, options: Option[], disabled: boolean, change: (option: Option) => void) => <label className={labelClass}>{label}<select required disabled={disabled} value={current} onChange={(event) => { const option = options.find((item) => item.code === event.target.value); if (option) change(option); }} className={inputClass}><option value="">{disabled ? 'Select previous location first' : `Select ${label.toLowerCase()}`}</option>{options.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>;

  return <>
    {select('Region', regionCode, regions, !regions.length, (option) => { setRegionCode(option.code); setProvinces([]); setCities([]); setBarangays([]); setProvinceCode(''); setCityCode(''); onChange({ region: option.name, province: '', city_municipality: '', barangay: '' }); })}
    {select('Province', provinceCode, provinces, !regionCode || !provinces.length, (option) => { setProvinceCode(option.code); setCities([]); setBarangays([]); setCityCode(''); onChange({ ...value, province: option.name, city_municipality: '', barangay: '' }); })}
    {select('City / municipality', cityCode, cities, !regionCode || (!!provinces.length && !provinceCode), (option) => { setCityCode(option.code); setBarangays([]); onChange({ ...value, city_municipality: option.name, barangay: '' }); void load('barangays', option.code).then(setBarangays).catch(() => setLoading('Unable to load barangays.')); })}
    {select('Barangay', value.barangay ? (barangays.find((item) => item.name.toLowerCase() === value.barangay.toLowerCase())?.code ?? '') : '', barangays, !cityCode, (option) => onChange({ ...value, barangay: option.name }))}
    {postalCode !== undefined && (postalCodes.length > 0 || postalCode) && <label className={labelClass}>Postal code<select required value={postalCode} onChange={(event) => onPostalCodeChange?.(event.target.value)} className={inputClass}><option value="">Select postal code</option>{(postalCodes.length > 0 ? postalCodes : [{ code: postalCode, name: postalCode }]).map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>}
    {loading && <p className="text-[10px] text-[#B85D3D] sm:col-span-2">{loading}</p>}
  </>;
}
