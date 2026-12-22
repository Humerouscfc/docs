import { deleteTax, saveTax } from '@/actions/admin';
import { Table } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { SettingsHead } from '@/components/settings-tabs';
import { requireOwner } from '@/lib/auth';
import { COUNTRIES, countryName, REGIONS } from '@/lib/countries';
import { db } from '@/lib/db';

export const metadata = { title: 'Taxes' };

export default async function Taxes() {
  await requireOwner();
  const rates = await db.taxRate.findMany({ orderBy: [{ country: 'asc' }, { state: 'asc' }] });
  return (
    <>
      <SettingsHead current="Taxes" />
      <div className="grid max-w-3xl grid-cols-1 gap-5">
        <p className="text-sm text-muted">Tax is added to your prices at checkout. A state or province rate replaces the country rate. Rates here are the ones you enter: check with an accountant about where you need to collect.</p>
        <Table head={['Where', 'Name', { label: 'Rate', right: true }, 'On shipping', '']} empty="No tax is being charged.">
          {rates.map((r) => (
            <tr key={r.id}>
              <td>{countryName(r.country)}{r.state && `, ${REGIONS[r.country]?.find(([c]) => c === r.state)?.[1] ?? r.state}`}</td><td>{r.name}</td><td className="text-right tabular-nums">{r.rateBps / 100}%</td><td>{r.taxesShipping ? 'Yes' : 'No'}</td>
              <td className="text-right"><ActionForm action={deleteTax} confirm="Delete this rate?"><input type="hidden" name="id" value={r.id} /><Submit className="link-bad">Delete</Submit></ActionForm></td>
            </tr>
          ))}
        </Table>
        <ActionForm action={saveTax} className="panel">
          <h2 className="mb-4 text-base">Add or replace a rate</h2>
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_9rem_7rem]">
            <label className="field">Where
              <select name="region" className="input">
                {COUNTRIES.flatMap((c) => [<option key={c.code} value={c.code}>{c.name}</option>, ...(REGIONS[c.code] ?? []).map(([code, name]) => <option key={`${c.code}-${code}`} value={`${c.code}-${code}`}>{c.name}, {name}</option>)])}
              </select>
            </label>
            <label className="field">Name<input name="name" className="input" placeholder="Sales tax" /></label>
            <label className="field">Percent<input name="percent" inputMode="decimal" className="input" placeholder="7.25" required /></label>
          </div>
          <label className="check mt-4"><input type="checkbox" name="taxesShipping" />Tax shipping too</label>
          <Submit className="btn mt-4">Save rate</Submit>
        </ActionForm>
      </div>
    </>
  );
}
