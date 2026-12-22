import Link from 'next/link';
import { deleteAddress, saveAddress } from '@/actions/account';
import { AddressFields } from '@/components/address-fields';
import { ActionForm, Submit } from '@/components/form';
import { AddressLines } from '@/components/summary';
import { requireUser } from '@/lib/auth';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';

export const metadata = { title: 'Addresses' };

export default async function Addresses({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await requireUser('/account/addresses');
  const { edit } = await searchParams;
  const addresses = await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: 'desc' }, { id: 'asc' }] });
  const editing = addresses.find((a) => a.id === edit);
  return (
    <>
      <h1 className="mb-6">Addresses</h1>
      {addresses.length > 0 && (
        <ul className="mb-10 grid gap-4 sm:grid-cols-2">
          {addresses.map(({ id, isDefault, userId: _userId, ...a }) => (
            <li key={id} className="panel">
              {isDefault && <p className="mb-2 text-sm font-semibold">Default</p>}
              <AddressLines address={{ ...a, country: countryName(a.country) }} />
              <div className="mt-4 flex gap-4 text-sm">
                <Link href={`/account/addresses?edit=${id}`} className="link">Edit</Link>
                <ActionForm action={deleteAddress} confirm="Delete this address?"><input type="hidden" name="id" value={id} /><Submit className="link">Delete</Submit></ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <section key={editing?.id ?? 'new'} className="max-w-xl">
        <h2 className="mb-4 text-xl">{editing ? 'Edit address' : 'Add an address'}</h2>
        <ActionForm action={saveAddress}>
          <input type="hidden" name="id" value={editing?.id ?? ''} />
          <AddressFields values={editing} />
          <label className="check mt-4"><input type="checkbox" name="isDefault" defaultChecked={editing?.isDefault} />Use as my default</label>
          <div className="mt-6 flex gap-3"><Submit>Save address</Submit>{editing && <Link className="btn-quiet" href="/account/addresses">Cancel</Link>}</div>
        </ActionForm>
      </section>
    </>
  );
}
