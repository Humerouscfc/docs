import Link from 'next/link';
import { Picture } from '@/components/bits';
import { ProductGrid } from '@/components/ui';
import { cardInclude, withRatings } from '@/lib/catalog';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export default async function Home() {
  const [settings, featured, collections, posts] = await Promise.all([
    getSettings(),
    db.product.findMany({ where: { status: 'ACTIVE', featured: true }, include: cardInclude, take: 8, orderBy: { createdAt: 'desc' } }).then(withRatings),
    db.collection.findMany({ where: { published: true, imageUrl: { not: null } }, orderBy: { position: 'asc' }, take: 3 }),
    db.content.findMany({ where: { kind: 'POST', published: true, publishedAt: { lte: new Date() } }, orderBy: { publishedAt: 'desc' }, take: 1 }),
  ]);

  return (
    <>
      <section className="wrap pt-5">
        <div className="grid overflow-hidden rounded-2xl bg-wash md:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col justify-center gap-5 p-8 lg:p-12">
            <h1 className="text-[clamp(2.4rem,1.6rem+2.9vw,4rem)] leading-[1.02]">{settings.heroTitle || settings.storeName}</h1>
            {settings.heroText && <p className="max-w-[34ch] text-lg text-muted">{settings.heroText}</p>}
            <Link href="/products" className="btn h-12 self-start px-6">Shop all products</Link>
          </div>
          {settings.heroImageUrl && (
            <div className="relative aspect-[3/2] md:order-none">
              <Picture src={settings.heroImageUrl} alt="" sizes="(min-width: 768px) 58vw, 100vw" className="object-cover" priority />
            </div>
          )}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="wrap mt-16">
          <div className="mb-6 flex items-baseline justify-between"><h2>Popular right now</h2><Link href="/products" className="link">See everything</Link></div>
          <ProductGrid products={featured} currency={settings.currency} />
        </section>
      )}

      {collections.length > 0 && (
        <section className="wrap mt-20">
          <h2 className="mb-6">Shop by collection</h2>
          <ul className="grid gap-5 md:grid-cols-3">
            {collections.map((c) => (
              <li key={c.id}>
                <Link href={`/collections/${c.handle}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
                    <Picture src={c.imageUrl!} alt="" sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                  </div>
                  <h3 className="mt-3 text-lg font-semibold group-hover:underline">{c.title}</h3>
                  <p className="text-muted">{c.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {posts.map((post) => (
        <section key={post.id} className="wrap mt-20">
          <Link href={`/blog/${post.handle}`} className="group grid items-center gap-8 md:grid-cols-2">
            {post.imageUrl && <div className="relative aspect-[3/2] overflow-hidden rounded-xl"><Picture src={post.imageUrl} alt="" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>}
            <div>
              <h2 className="text-3xl group-hover:underline">{post.title}</h2>
              <p className="mt-3 max-w-prose text-lg text-muted">{post.excerpt}</p>
            </div>
          </Link>
        </section>
      ))}
    </>
  );
}
