import Papa from 'papaparse';
import { db } from './db';
import { UserError } from './errors';
import { parseMoney } from './format';
import { productInput, type ProductInput } from './product-input';
import { saveProduct } from './products';

type Row = Record<string, string | undefined>;
const amount = (cents: number | null) => (cents == null ? '' : (cents / 100).toFixed(2));

/** Uses Shopify's product CSV columns, so catalogs can move in either direction. */
export async function exportProducts() {
  const products = await db.product.findMany({ orderBy: { createdAt: 'asc' }, include: { variants: { orderBy: { position: 'asc' } }, images: { orderBy: { position: 'asc' } } } });
  const rows = products.flatMap((p) =>
    Array.from({ length: Math.max(p.variants.length, p.images.length) }, (_, i) => {
      const v = p.variants[i];
      const image = p.images[i];
      const names = p.optionNames.length ? p.optionNames : ['Title'];
      const values = p.optionNames.length ? v?.options : ['Default Title'];
      const first = i === 0;
      return {
        Handle: p.handle,
        Title: first ? p.title : '',
        'Body (HTML)': first ? p.description : '',
        Vendor: first ? p.vendor : '',
        Type: first ? p.productType : '',
        Tags: first ? p.tags.join(', ') : '',
        Published: first ? String(p.status === 'ACTIVE') : '',
        ...Object.fromEntries([0, 1, 2].flatMap((n) => [[`Option${n + 1} Name`, first ? (names[n] ?? '') : ''], [`Option${n + 1} Value`, v ? (values?.[n] ?? '') : '']])),
        'Variant SKU': v?.sku ?? '',
        'Variant Grams': v ? String(v.weightGrams) : '',
        'Variant Inventory Tracker': v?.trackInventory ? 'shopify' : '',
        'Variant Inventory Qty': v ? String(v.inventory) : '',
        'Variant Inventory Policy': v ? (v.allowBackorder ? 'continue' : 'deny') : '',
        'Variant Price': v ? amount(v.price) : '',
        'Variant Compare At Price': v ? amount(v.compareAtPrice) : '',
        'Variant Requires Shipping': v ? String(p.requiresShipping) : '',
        'Variant Taxable': v ? String(p.taxable) : '',
        'Variant Barcode': v?.barcode ?? '',
        'Image Src': image?.url ?? '',
        'Image Position': image ? String(i + 1) : '',
        'Image Alt Text': image?.alt ?? '',
        'SEO Title': first ? p.seoTitle : '',
        'SEO Description': first ? p.seoDescription : '',
        'Variant Image': v?.imageUrl ?? '',
        'Cost per item': v ? amount(v.cost) : '',
        Status: first ? p.status.toLowerCase() : '',
      };
    }),
  );
  return Papa.unparse(rows);
}

const isTrue = (value: string | undefined, fallback: boolean) => (value ? value.toLowerCase() === 'true' : fallback);
const price = (value: string | undefined, label: string) => {
  const cents = parseMoney(value ?? '');
  if (cents == null) throw new UserError(`${label} “${value ?? ''}” is not an amount`);
  return cents;
};

function toInput(rows: Row[]): ProductInput {
  const head = rows[0];
  const names = [1, 2, 3].map((n) => head[`Option${n} Name`]?.trim() ?? '').filter(Boolean);
  const single = names.length === 0 || (names[0] === 'Title' && head['Option1 Value'] === 'Default Title');
  const optionNames = single ? [] : names;
  const variantRows = rows.filter((r) => r['Variant Price']?.trim());
  const status = head.Status?.toUpperCase();

  return {
    title: head.Title ?? '',
    handle: head.Handle ?? '',
    description: head['Body (HTML)'] ?? '',
    vendor: head.Vendor ?? '',
    productType: head.Type ?? '',
    tags: (head.Tags ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    status: status === 'ACTIVE' || status === 'ARCHIVED' || status === 'DRAFT' ? status : isTrue(head.Published, false) ? 'ACTIVE' : 'DRAFT',
    featured: false,
    taxable: isTrue(head['Variant Taxable'], true),
    requiresShipping: isTrue(head['Variant Requires Shipping'], true),
    seoTitle: head['SEO Title'] ?? '',
    seoDescription: head['SEO Description'] ?? '',
    optionNames,
    images: rows
      .filter((r) => r['Image Src'])
      .sort((a, b) => Number(a['Image Position'] || 0) - Number(b['Image Position'] || 0))
      .map((r) => ({ url: r['Image Src']!, alt: r['Image Alt Text'] ?? '' })),
    variants: variantRows.map((r) => ({
      options: optionNames.map((_, n) => r[`Option${n + 1} Value`] ?? ''),
      sku: r['Variant SKU'] ?? '',
      barcode: r['Variant Barcode'] ?? '',
      price: price(r['Variant Price'], 'Price'),
      compareAtPrice: r['Variant Compare At Price'] ? price(r['Variant Compare At Price'], 'Compare-at price') : null,
      cost: r['Cost per item'] ? price(r['Cost per item'], 'Cost') : null,
      weightGrams: Math.round(Number(r['Variant Grams']) || 0),
      trackInventory: Boolean(r['Variant Inventory Tracker']),
      allowBackorder: r['Variant Inventory Policy'] === 'continue',
      inventory: Math.trunc(Number(r['Variant Inventory Qty']) || 0),
      inventoryWas: 0,
      imageUrl: r['Variant Image'] || null,
    })),
  };
}

export async function importProducts(csv: string) {
  const { data } = Papa.parse<Row>(csv, { header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.replace(/^\uFEFF/, '').trim() });
  if (!data.length || !('Handle' in data[0]) || !('Variant Price' in data[0])) {
    throw new UserError('This does not look like a product CSV. It needs at least Handle, Title and Variant Price columns.');
  }
  const groups = Map.groupBy(data.filter((r) => r.Handle?.trim()), (r) => r.Handle!.trim());
  let created = 0;
  let updated = 0;
  const failures: string[] = [];

  for (const [handle, rows] of groups) {
    try {
      const parsed = productInput.safeParse(toInput(rows));
      if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
      const input = parsed.data;
      const existing = await db.product.findUnique({ where: { handle: input.handle }, include: { variants: true } });
      if (existing) {
        input.featured = existing.featured;
        for (const v of input.variants) {
          const match = existing.variants.find((e) => e.options.join('\u0000') === v.options.join('\u0000'));
          if (match) Object.assign(v, { id: match.id, inventoryWas: match.inventory });
        }
      }
      await saveProduct(existing?.id ?? null, input);
      if (existing) updated++;
      else created++;
    } catch (error) {
      const known = error instanceof UserError;
      if (!known) console.error(`Import failed for ${handle}`, error);
      failures.push(`${handle}: ${known ? error.message : 'could not be saved. Check for a SKU that another product already uses'}`);
    }
  }
  return { created, updated, failures };
}
