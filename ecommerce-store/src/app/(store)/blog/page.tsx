import Link from 'next/link';
import { Picture } from '@/components/bits';
import { db } from '@/lib/db';
import { date } from '@/lib/format';

export const metadata = { title: 'Journal' };

export default async function Blog() {
  const posts = await db.content.findMany({ where: { kind: 'POST', published: true, publishedAt: { lte: new Date() } }, orderBy: { publishedAt: 'desc' } });
  return (
    <div className="wrap pt-10">
      <h1 className="mb-8">Journal</h1>
      {posts.length === 0 && <p className="text-muted">Nothing here yet.</p>}
      <ul className="grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((p) => (
          <li key={p.id}>
            <Link href={`/blog/${p.handle}`} className="group block">
              <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-wash">{p.imageUrl && <Picture src={p.imageUrl} alt="" sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />}</div>
              <h2 className="mt-4 text-xl group-hover:underline">{p.title}</h2>
              <p className="mt-1 text-muted">{p.excerpt}</p>
              <p className="mt-2 text-sm text-muted">{date(p.publishedAt)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
