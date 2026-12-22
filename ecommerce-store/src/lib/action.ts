import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { UserError } from './errors';

export type FormState = { error?: string; ok?: string };

/** Turns expected failures into form messages. Everything else, including redirects, propagates. */
export async function attempt(fn: () => Promise<string | void>): Promise<FormState> {
  try {
    return { ok: (await fn()) || undefined };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    if (error instanceof ZodError) return { error: error.issues[0].message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { error: `That ${[error.meta?.target].flat().at(-1) ?? 'value'} is already in use.` };
    }
    throw error;
  }
}

export const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
export const fields = (form: FormData) => Object.fromEntries(form) as Record<string, string>;
