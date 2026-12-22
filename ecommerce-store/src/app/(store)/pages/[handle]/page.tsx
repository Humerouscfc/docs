import type { Metadata } from 'next';
import { loadContent } from '@/lib/content';
import { plainText, renderRich } from '@/lib/rich-text';

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await loadContent('PAGE', (await params).handle);
  return { title: p.title, description: p.seoDescription || plainText(p.body) };
}

export default async function Page({ params }: Props) {
  const page = await loadContent('PAGE', (await params).handle);
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pt-12">
      <h1>{page.title}</h1>
      <div className="prose mt-6 text-lg" dangerouslySetInnerHTML={{ __html: renderRich(page.body) }} />
    </article>
  );
}
