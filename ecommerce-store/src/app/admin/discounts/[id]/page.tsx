import { notFound } from 'next/navigation';
import { deleteDiscount, saveDiscount } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { centsToInput } from '@/lib/format';

const day = (value?: Date | null) => value?.toISOString().slice(0, 10);

export default async function EditDiscount({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const [d, collections] = await Promise.all([id === 'new' ? null : db.discount.findUnique({ where: { id } }), db.collection.findMany({ orderBy: { title: 'asc' } })]);
  if (id !== 'new' && !d) notFound();
  return (
    <>
      <PageHead title={d?.code ?? 'New discount code'} back={{ href: '/admin/discounts', label: 'Discounts' }}>
        {d && <ActionForm action={deleteDiscount} confirm={`Delete ${d.code}?`}><input type="hidden" name="id" value={d.id} /><Submit className="btn-quiet text-bad">Delete</Submit></ActionForm>}
      </PageHead>
      <ActionForm action={saveDiscount} className="panel grid max-w-2xl gap-4 sm:grid-cols-2">
        <input type="hidden" name="id" value={d?.id ?? ''} />
        <label className="field sm:col-span-2">Code<input name="code" className="input uppercase" defaultValue={d?.code} required /></label>
        <label className="field">Type<select name="type" className="input" defaultValue={d?.type ?? 'PERCENTAGE'}><option value="PERCENTAGE">Percentage off</option><option value="FIXED">Amount off</option><option value="FREE_SHIPPING">Free shipping</option></select></label>
        <label className="field"><span>Value <span className="text-muted">(percent or amount)</span></span><input name="value" inputMode="decimal" className="input" defaultValue={d ? (d.type === 'FIXED' ? centsToInput(d.value) : d.value) : ''} /></label>
        <label className="field">Applies to<select name="collectionId" className="input" defaultValue={d?.collectionId ?? ''}><option value="">Everything</option>{collections.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label className="field">Minimum order<input name="minSubtotal" inputMode="decimal" className="input" defaultValue={d?.minSubtotal ? centsToInput(d.minSubtotal) : ''} placeholder="None" /></label>
        <label className="field">Starts<input name="startsAt" type="date" className="input" defaultValue={day(d?.startsAt)} /></label>
        <label className="field">Ends<input name="endsAt" type="date" className="input" defaultValue={day(d?.endsAt)} /></label>
        <label className="field">Total uses allowed<input name="usageLimit" type="number" min={1} className="input" defaultValue={d?.usageLimit ?? ''} placeholder="No limit" /></label>
        <div className="grid content-end gap-3">
          <label className="check"><input type="checkbox" name="oncePerCustomer" defaultChecked={d?.oncePerCustomer} />Once per customer</label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={d?.active ?? true} />Active</label>
        </div>
        <Submit className="btn justify-self-start">Save code</Submit>
      </ActionForm>
    </>
  );
}
