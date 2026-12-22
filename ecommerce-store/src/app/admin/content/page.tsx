import Link from 'next/link';
import { PageHead, Table } from '@/components/admin';
import { Badge } from '@/components/status';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { date } from '@/lib/format';

export const metadata = { title: 'Content' };

export default async function ContentList() {
  await requireStaff();
  const items = await db.content.findMany({ orderBy: [{ kind: 'asc' }, { publishedAt: 'desc' }] });
  return (
    <>
      <PageHead title="Content"><Link href="/admin/content/new-page" className="btn-quiet">Add page</Link><Link href="/admin/content/new-post" className="btn">Write a post</Link></PageHead>
      <Table head={['Title', 'Kind', 'Date', 'Status']} empty="No pages or posts yet.">
        {items.map((c) => (
          <tr key={c.id}><td><Link href={`/admin/content/${c.id}`} className="font-medium hover:underline">{c.title}</Link></td><td>{c.kind === 'PAGE' ? 'Page' : 'Journal post'}</td><td>{date(c.publishedAt)}</td><td><Badge tone={c.published ? 'good' : 'plain'}>{!c.published ? 'Draft' : c.publishedAt > new Date() ? 'Scheduled' : 'Published'}</Badge></td></tr>
        ))}
      </Table>
    </>
  );
}
