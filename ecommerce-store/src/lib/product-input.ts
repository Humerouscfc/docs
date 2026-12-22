import { z } from 'zod';
import { slugify } from './format';

const cents = z.number().int().min(0).max(1_000_000_000);
export const imageUrl = z.string().trim().max(2000).regex(/^(\/(?!\/)|https?:\/\/)/, 'Image addresses must start with https://');

export const variantInput = z.object({
  id: z.string().optional(),
  options: z.array(z.string().trim().min(1)).max(3),
  sku: z.string().trim().max(100).transform((s) => s || null),
  barcode: z.string().trim().max(100),
  price: cents,
  compareAtPrice: cents.nullable(),
  cost: cents.nullable(),
  weightGrams: z.number().int().min(0).max(1_000_000),
  trackInventory: z.boolean(),
  allowBackorder: z.boolean(),
  inventory: z.number().int().min(-1_000_000).max(1_000_000),
  /** What the editor showed when it loaded, so a save applies the change rather than overwriting sales made meanwhile. */
  inventoryWas: z.number().int(),
  imageUrl: imageUrl.nullable(),
});

export const productInput = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(200),
    handle: z.string().trim().max(200).transform(slugify),
    description: z.string().max(100_000),
    vendor: z.string().trim().max(100),
    productType: z.string().trim().max(100),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(60)).max(100).transform((tags) => [...new Set(tags)]),
    status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
    featured: z.boolean(),
    taxable: z.boolean(),
    requiresShipping: z.boolean(),
    seoTitle: z.string().trim().max(200),
    seoDescription: z.string().trim().max(400),
    optionNames: z.array(z.string().trim().min(1, 'Name every option').max(50)).max(3),
    images: z.array(z.object({ url: imageUrl, alt: z.string().trim().max(300) })).max(50),
    variants: z.array(variantInput).min(1, 'Add at least one variant').max(250),
  })
  .refine((p) => new Set(p.optionNames).size === p.optionNames.length, 'Option names must be different')
  .refine((p) => p.variants.every((v) => v.options.length === p.optionNames.length), 'Every variant needs a value for each option')
  .refine((p) => new Set(p.variants.map((v) => v.options.join('\u0000'))).size === p.variants.length, 'Two variants have the same options')
  .transform((p) => ({ ...p, handle: p.handle || slugify(p.title) || 'product' }));

export type ProductInput = z.input<typeof productInput>;
export type VariantInput = z.input<typeof variantInput>;
