import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Listing } from '@/components/listing';
import type { CatalogQuery } from '@/lib/catalog';
import { db } from '@/lib/db';
import { plainText } from '@/lib/rich-text';

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<CatalogQuery> };

const load = cache(async (handle: string) => (await db.collection.findFirst({ where: { handle, published: true } })) ?? notFound());

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).handle);
  return { title: c.title, description: plainText(c.description), alternates: { canonical: `/collections/${c.handle}` } };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const collection = await load((await params).handle);
  return (
    <div className="wrap pt-10">
      <h1>{collection.title}</h1>
      {collection.description && <p className="mb-6 mt-2 max-w-prose text-lg text-muted">{collection.description}</p>}
      <Listing path={`/collections/${collection.handle}`} query={await searchParams} collection={collection} />
    </div>
  );
}
