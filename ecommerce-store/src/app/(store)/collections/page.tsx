import Link from 'next/link';
import { Picture } from '@/components/bits';
import { db } from '@/lib/db';

export const metadata = { title: 'Collections' };

export default async function Collections() {
  const collections = await db.collection.findMany({ where: { published: true }, orderBy: { position: 'asc' } });
  return (
    <div className="wrap pt-10">
      <h1 className="mb-8">Collections</h1>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((c) => (
          <li key={c.id}>
            <Link href={`/collections/${c.handle}`} className="group block">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
                {c.imageUrl && <Picture src={c.imageUrl} alt="" sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" />}
              </div>
              <p className="mt-3 text-lg font-semibold group-hover:underline">{c.title}</p>
              <p className="text-muted">{c.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
