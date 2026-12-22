import { deleteRate, deleteZone, saveRate, saveZone } from '@/actions/admin';
import { ActionForm, Submit } from '@/components/form';
import { SettingsHead } from '@/components/settings-tabs';
import { requireOwner } from '@/lib/auth';
import { COUNTRIES, countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Shipping' };

function ZoneForm({ zone }: { zone?: { id: string; name: string; countries: string[] } }) {
  return (
    <ActionForm action={saveZone} className="mt-4 grid gap-4">
      <input type="hidden" name="id" value={zone?.id ?? ''} />
      <label className="field">Zone name<input name="name" className="input" defaultValue={zone?.name} required /></label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Countries</legend>
        <div className="grid max-h-60 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-3">
          {[{ code: '*', name: 'Everywhere else' }, ...COUNTRIES].map((c) => <label key={c.code} className="check text-sm"><input type="checkbox" name="countries" value={c.code} defaultChecked={zone?.countries.includes(c.code)} />{c.name}</label>)}
        </div>
      </fieldset>
      <Submit className="btn justify-self-start">Save zone</Submit>
    </ActionForm>
  );
}

export default async function Shipping() {
  await requireOwner();
  const [zones, { currency }] = await Promise.all([db.shippingZone.findMany({ orderBy: { name: 'asc' }, include: { rates: { orderBy: { price: 'asc' } } } }), getSettings()]);
  return (
    <>
      <SettingsHead current="Shipping" />
      <div className="grid max-w-3xl grid-cols-1 gap-5">
        {zones.map((z) => (
          <section key={z.id} className="panel">
            <div className="flex justify-between gap-4">
              <div><h2 className="text-lg">{z.name}</h2><p className="text-sm text-muted">{z.countries.map(countryName).join(', ')}</p></div>
              <ActionForm action={deleteZone} confirm={`Delete ${z.name} and its rates?`}><input type="hidden" name="id" value={z.id} /><Submit className="link-bad">Delete</Submit></ActionForm>
            </div>
            <ul className="my-4 divide-y border-y text-sm">
              {z.rates.length === 0 && <li className="py-3 text-bad">No rates, so customers here cannot check out.</li>}
              {z.rates.map((r) => (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <span className="flex-1"><span className="font-medium">{r.name}</span> <span className="text-muted">{[r.detail, r.minSubtotal && `orders from ${money(r.minSubtotal, currency)}`, r.maxSubtotal != null && `orders up to ${money(r.maxSubtotal, currency)}`, r.maxGrams != null && `up to ${r.maxGrams / 1000} kg`].filter(Boolean).join(', ')}</span></span>
                  <span className="tabular-nums">{r.price ? money(r.price, currency) : 'Free'}</span>
                  <ActionForm action={deleteRate} confirm={`Delete ${r.name}?`}><input type="hidden" name="id" value={r.id} /><Submit className="link-bad">Delete</Submit></ActionForm>
                </li>
              ))}
            </ul>
            <details>
              <summary className="link text-sm">Add a rate</summary>
              <ActionForm action={saveRate} className="mt-4 grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="zoneId" value={z.id} />
                <label className="field">Name<input name="name" className="input" placeholder="Standard" required /></label>
                <label className="field">Delivery time<input name="detail" className="input" placeholder="3 to 5 days" /></label>
                <label className="field">Price<input name="price" inputMode="decimal" className="input" placeholder="0 for free" required /></label>
                <label className="field">Orders from<input name="minSubtotal" inputMode="decimal" className="input" placeholder="Any" /></label>
                <label className="field">Orders up to<input name="maxSubtotal" inputMode="decimal" className="input" placeholder="Any" /></label>
                <label className="field">Weight up to, kg<input name="maxKg" inputMode="decimal" className="input" placeholder="Any" /></label>
                <Submit className="btn justify-self-start">Add rate</Submit>
              </ActionForm>
            </details>
            <details className="mt-3"><summary className="link text-sm">Edit zone</summary><ZoneForm zone={z} /></details>
          </section>
        ))}
        <details className="panel" open={!zones.length}><summary className="font-semibold">Add a zone</summary><ZoneForm /></details>
      </div>
    </>
  );
}
