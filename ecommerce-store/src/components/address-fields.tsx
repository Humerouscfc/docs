'use client';

import { useState } from 'react';
import { COUNTRIES, REGIONS } from '@/lib/countries';

type Values = Partial<Record<'name' | 'line1' | 'line2' | 'city' | 'state' | 'zip' | 'country' | 'phone', string>>;

export function AddressFields({ values = {} }: { values?: Values }) {
  const [country, setCountry] = useState(values.country ?? 'US');
  const regions = REGIONS[country];
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <label className="field sm:col-span-6">
        Country
        <select name="country" className="input" value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country">
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="field sm:col-span-6">
        Full name
        <input name="name" className="input" defaultValue={values.name} required autoComplete="name" />
      </label>
      <label className="field sm:col-span-6">
        Street address
        <input name="line1" className="input" defaultValue={values.line1} required autoComplete="address-line1" />
      </label>
      <label className="field sm:col-span-6">
        <span>Apartment, suite <span className="text-muted">(optional)</span></span>
        <input name="line2" className="input" defaultValue={values.line2} autoComplete="address-line2" />
      </label>
      <label className="field sm:col-span-2">
        City
        <input name="city" className="input" defaultValue={values.city} required autoComplete="address-level2" />
      </label>
      <label className="field sm:col-span-2">
        {regions ? (country === 'CA' ? 'Province' : 'State') : 'Region'}
        {regions ? (
          <select key={country} name="state" className="input" defaultValue={values.state ?? ''} required autoComplete="address-level1">
            <option value="" disabled>Choose</option>
            {regions.map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
        ) : (
          <input key={country} name="state" className="input" defaultValue={values.state} autoComplete="address-level1" />
        )}
      </label>
      <label className="field sm:col-span-2">
        Postal code
        <input name="zip" className="input" defaultValue={values.zip} required autoComplete="postal-code" />
      </label>
      <label className="field sm:col-span-6">
        <span>Phone <span className="text-muted">(optional, for delivery problems)</span></span>
        <input name="phone" type="tel" className="input" defaultValue={values.phone} autoComplete="tel" />
      </label>
    </div>
  );
}
