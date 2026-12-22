import type { Metadata } from 'next';
import { Picture } from '@/components/bits';
import { loadContent } from '@/lib/content';
import { date } from '@/lib/format';
import { renderRich } from '@/lib/rich-text';

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await loadContent('POST', (await params).handle);
  return { title: p.title, description: p.seoDescription || p.excerpt, openGraph: { type: 'article', images: p.imageUrl ? [p.imageUrl] : [] } };
}

export default async function Post({ params }: Props) {
  const post = await loadContent('POST', (await params).handle);
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pt-12">
      <h1>{post.title}</h1>
      <p className="mt-3 text-muted">{[post.author, date(post.publishedAt)].filter(Boolean).join(', ')}</p>
      {post.imageUrl && <div className="relative mt-8 aspect-[3/2] overflow-hidden rounded-2xl"><Picture src={post.imageUrl} alt="" sizes="(min-width: 768px) 48rem, 100vw" className="object-cover" priority /></div>}
      <div className="prose mt-8 text-lg" dangerouslySetInnerHTML={{ __html: renderRich(post.body) }} />
    </article>
  );
}
