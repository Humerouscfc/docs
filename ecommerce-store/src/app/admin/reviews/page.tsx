import Link from 'next/link';
import { moderateReview } from '@/actions/admin';
import { PageHead, Tabs } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { Stars } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { date } from '@/lib/format';

export const metadata = { title: 'Reviews' };
const views = { PENDING: 'Waiting', APPROVED: 'Published', REJECTED: 'Rejected' } as const;

export default async function Reviews({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireStaff();
  const { view } = await searchParams;
  const status = view && view in views ? (view as keyof typeof views) : 'PENDING';
  const reviews = await db.review.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, take: 200, include: { product: true, user: true } });
  return (
    <>
      <PageHead title="Reviews" />
      <Tabs current={views[status]} items={Object.entries(views).map(([key, label]) => ({ href: `/admin/reviews?view=${key}`, label }))} />
      {reviews.length === 0 && <p className="panel py-12 text-center text-muted">No reviews here.</p>}
      <ul className="grid gap-4">
        {reviews.map((r) => (
          <li key={r.id} className="panel text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><Stars value={r.rating} /><Link href={`/products/${r.product.handle}`} className="link">{r.product.title}</Link></div>
            {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
            <p className="mt-1 whitespace-pre-line">{r.body}</p>
            <p className="mt-2 text-muted">{r.user.name}, {date(r.createdAt)}{r.verified && ', bought this product'}</p>
            <ActionForm action={moderateReview} className="mt-3">
              <input type="hidden" name="id" value={r.id} />
              <div className="flex gap-2">
                {status !== 'APPROVED' && <Submit className="btn" name="status" value="APPROVED">Publish</Submit>}
                {status !== 'REJECTED' && <Submit className="btn-quiet" name="status" value="REJECTED">Reject</Submit>}
              </div>
            </ActionForm>
          </li>
        ))}
      </ul>
    </>
  );
}
