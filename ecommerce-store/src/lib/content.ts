import type { ContentKind } from '@prisma/client';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';

export const loadContent = cache(async (kind: ContentKind, handle: string) => {
  const content = await db.content.findUnique({ where: { kind_handle: { kind, handle } } });
  return content?.published && content.publishedAt <= new Date() ? content : notFound();
});
