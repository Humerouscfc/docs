import { cache } from 'react';
import { db } from './db';

export const getSettings = cache(async () => {
  const existing = await db.settings.findUnique({ where: { id: 1 } });
  return existing ?? db.settings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
});

export const appUrl = () => (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
