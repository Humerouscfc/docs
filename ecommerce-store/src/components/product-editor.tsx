'use client';

import { useState, useTransition } from 'react';
import { saveProductAction } from '@/actions/admin';
import type { FormState } from '@/lib/action';
import { centsToInput, parseMoney } from '@/lib/format';
import type { ProductInput, VariantInput } from '@/lib/product-input';
import { Picture } from './bits';
import { uploadImage } from './image-field';

type Option = { name: string; values: string };
/** Money and counts stay as typed text until save, so half-typed values are never rewritten under the cursor. */
type Row = Omit<VariantInput, 'price' | 'compareAtPrice' | 'cost' | 'inventory' | 'weightGrams' | 'sku'> & { sku: string; price: string; compareAtPrice: string; cost: string; inventory: string; weightGrams: string };

const key = (options: string[]) => options.join('\u0000');
const split = (values: string) => [...new Set(values.split(',').map((v) => v.trim()).filter(Boolean))];
const emptyRow = (options: string[] = []): Row => ({
  options, sku: '', barcode: '', price: '', compareAtPrice: '', cost: '', weightGrams: '0', trackInventory: true, allowBackorder: false, inventory: '0', inventoryWas: 0, imageUrl: null,
});

export type EditorProduct = Omit<ProductInput, 'variants'> & { variants: (Omit<VariantInput, 'sku'> & { sku: string })[] };

export function ProductEditor({ id, product, types, vendors }: { id: string | null; product: EditorProduct; types: string[]; vendors: string[] }) {
  const [p, setP] = useState(product);
  const [tags, setTags] = useState(product.tags.join(', '));
  const [options, setOptions] = useState<Option[]>(product.optionNames.map((name, i) => ({ name, values: [...new Set(product.variants.map((v) => v.options[i]))].join(', ') })));
  const [rows, setRows] = useState<Row[]>(
    product.variants.length
      ? product.variants.map((v) => ({ ...v, price: centsToInput(v.price), compareAtPrice: centsToInput(v.compareAtPrice), cost: centsToInput(v.cost), inventory: String(v.inventory), weightGrams: String(v.weightGrams) }))
      : [emptyRow()],
  );
  const [state, setState] = useState<FormState>({});
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();

  const set = <K extends keyof EditorProduct>(name: K, value: EditorProduct[K]) => setP((old) => ({ ...old, [name]: value }));
  const setRow = (index: number, change: Partial<Row>) => setRows((old) => old.map((r, i) => (i === index ? { ...r, ...change } : r)));

  const applyOptions = (next: Option[]) => {
    setOptions(next);
    const lists = next.map((o) => split(o.values));
    if (lists.some((l) => !l.length)) return;
    const combos = lists.reduce<string[][]>((acc, list) => acc.flatMap((c) => list.map((v) => [...c, v])), [[]]).slice(0, 250);
    setRows((old) => {
      const existing = new Map(old.map((r) => [key(r.options), r]));
      const template = old[0] ?? emptyRow();
      return combos.map(
        (combo) =>
          existing.get(key(combo)) ??
          // Adding the first option turns the plain product into its first variant instead of discarding it.
          (old.length === 1 && !old[0].options.length && combo === combos[0]
            ? { ...old[0], options: combo }
            : { ...emptyRow(combo), price: template.price, compareAtPrice: template.compareAtPrice, cost: template.cost, weightGrams: template.weightGrams }),
      );
    });
  };

  const save = () => {
    const amount = (value: string, label: string, required: boolean) => {
      if (!value.trim() && !required) return null;
      const cents = parseMoney(value);
      if (cents == null) throw new Error(`${label} must be an amount like 12.50.`);
      return cents;
    };
    const whole = (value: string, label: string) => {
      if (!/^-?\d+$/.test(value.trim())) throw new Error(`${label} must be a whole number.`);
      return Number(value);
    };
    let input: ProductInput;
    try {
      if (options.some((o) => !o.name.trim() || !split(o.values).length)) throw new Error('Give every option a name and at least one value, or remove it.');
      input = {
        ...p,
        tags: split(tags),
        optionNames: options.map((o) => o.name),
        variants: rows.map((r) => {
          const label = r.options.join(' / ');
          const named = (field: string) => (label ? `${field} for ${label}` : field);
          return {
            ...r,
            price: amount(r.price, named('Price'), true)!,
            compareAtPrice: amount(r.compareAtPrice, named('Compare-at price'), false),
            cost: amount(r.cost, named('Cost'), false),
            inventory: whole(r.inventory, named('Stock')),
            weightGrams: whole(r.weightGrams, named('Weight')),
          };
        }),
      };
    } catch (error) {
      setState({ error: (error as Error).message });
      return;
    }
    startSaving(async () => {
      const result = await saveProductAction(id, input);
      setState(result ?? {});
      // New variants now have ids and stock has moved, so start again from what was stored.
      if (result?.ok) window.location.reload();
    });
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setState({});
    try {
      for (const file of files) {
        const url = await uploadImage(file);
        setP((old) => ({ ...old, images: [...old.images, { url, alt: '' }] }));
      }
    } catch (error) {
      setState({ error: (error as Error).message });
    }
    setUploading(false);
  };
  const moveImage = (from: number, to: number) => {
    const images = [...p.images];
    images.splice(to, 0, images.splice(from, 1)[0]);
    set('images', images);
  };

  const cell = 'input min-h-9 px-2 py-1 text-sm';
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <section className="panel grid gap-4">
          <label className="field">Title<input className="input" value={p.title} onChange={(e) => set('title', e.target.value)} /></label>
          <label className="field"><span>Description <span className="text-muted">(Markdown or HTML)</span></span><textarea className="input" rows={8} value={p.description} onChange={(e) => set('description', e.target.value)} /></label>
        </section>

        <section className="panel">
          <h2 className="mb-3 text-base">Images</h2>
          <ul className="flex flex-wrap gap-4">
            {p.images.map((image, i) => (
              <li key={image.url + i} className="w-36">
                <span className="relative block aspect-square overflow-hidden rounded-lg bg-wash"><Picture src={image.url} alt={image.alt} sizes="144px" className="object-cover" /></span>
                <input aria-label={`Description of image ${i + 1}`} placeholder="Describe image" className={`${cell} mt-2`} value={image.alt} onChange={(e) => set('images', p.images.map((x, n) => (n === i ? { ...x, alt: e.target.value } : x)))} />
                <span className="mt-1 flex gap-3 text-sm">
                  {i > 0 && <button type="button" className="link" onClick={() => moveImage(i, i - 1)}>Earlier</button>}
                  <button type="button" className="link-bad" onClick={() => set('images', p.images.filter((_, n) => n !== i))}>Remove</button>
                </span>
              </li>
            ))}
          </ul>
          <label className="btn-quiet mt-4 cursor-pointer">{uploading ? 'Uploading…' : 'Add images'}<input type="file" accept="image/*" multiple className="sr-only" disabled={uploading} onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} /></label>
        </section>

        <section className="panel">
          <h2 className="mb-3 text-base">Options</h2>
          <div className="grid gap-3">
            {options.map((o, i) => (
              <div key={i} className="grid items-end gap-3 sm:grid-cols-[10rem_1fr_auto]">
                <label className="field">Name<input className="input" placeholder="Size" value={o.name} onChange={(e) => setOptions(options.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} /></label>
                <label className="field">Values, separated by commas<input className="input" placeholder="Small, Medium, Large" defaultValue={o.values} onBlur={(e) => applyOptions(options.map((x, n) => (n === i ? { ...x, values: e.target.value } : x)))} /></label>
                <button type="button" className="link-bad pb-3" onClick={() => {
                  const next = options.filter((_, n) => n !== i);
                  setOptions(next);
                  const seen = new Set<string>();
                  setRows((old) => old.map((r) => ({ ...r, options: r.options.filter((_, n) => n !== i) })).filter((r) => !seen.has(key(r.options)) && seen.add(key(r.options))));
                }}>Remove</button>
              </div>
            ))}
            {options.length < 3 && <button type="button" className="btn-quiet justify-self-start" onClick={() => setOptions([...options, { name: '', values: '' }])}>Add an option</button>}
          </div>
        </section>

        <section className="panel">
          <h2 className="mb-3 text-base">{options.length ? `Variants (${rows.length})` : 'Price and stock'}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] text-left text-sm [&_td]:p-1.5 [&_th]:p-1.5 [&_th]:font-medium [&_th]:text-muted">
              <thead><tr>{options.length > 0 && <th>Variant</th>}<th>Price</th><th>Compare at</th><th>Cost</th><th>Stock</th><th>SKU</th><th>Barcode</th><th>Grams</th><th>Image</th><th>Track</th><th>Backorder</th></tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const name = r.options.join(' / ') || 'product';
                  const input = (field: 'price' | 'compareAtPrice' | 'cost' | 'inventory' | 'sku' | 'barcode' | 'weightGrams', label: string, width: string) => (
                    <td><input aria-label={`${label}, ${name}`} className={`${cell} ${width}`} inputMode={field === 'sku' || field === 'barcode' ? undefined : 'decimal'} value={r[field]} onChange={(e) => setRow(i, { [field]: e.target.value })} /></td>
                  );
                  return (
                    <tr key={key(r.options)}>
                      {options.length > 0 && <td className="whitespace-nowrap font-medium">{name}</td>}
                      {input('price', 'Price', 'w-20')}
                      {input('compareAtPrice', 'Compare-at price', 'w-20')}
                      {input('cost', 'Cost', 'w-20')}
                      {input('inventory', 'Stock', 'w-16')}
                      {input('sku', 'SKU', 'w-28')}
                      {input('barcode', 'Barcode', 'w-28')}
                      {input('weightGrams', 'Weight in grams', 'w-16')}
                      <td>
                        <select aria-label={`Image, ${name}`} className={`${cell} w-24`} value={r.imageUrl ?? ''} onChange={(e) => setRow(i, { imageUrl: e.target.value || null })}>
                          <option value="">None</option>
                          {r.imageUrl && !p.images.some((x) => x.url === r.imageUrl) && <option value={r.imageUrl}>Current</option>}
                          {p.images.map((x, n) => <option key={x.url + n} value={x.url}>Image {n + 1}</option>)}
                        </select>
                      </td>
                      <td><input type="checkbox" aria-label={`Track stock, ${name}`} checked={r.trackInventory} onChange={(e) => setRow(i, { trackInventory: e.target.checked })} /></td>
                      <td><input type="checkbox" aria-label={`Allow backorders, ${name}`} checked={r.allowBackorder} onChange={(e) => setRow(i, { allowBackorder: e.target.checked })} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel grid gap-4">
          <h2 className="text-base">Search engine listing</h2>
          <label className="field"><span>Address <span className="text-muted">/products/…</span></span><input className="input" value={p.handle} placeholder="Made from the title" onChange={(e) => set('handle', e.target.value)} /></label>
          <label className="field">Page title<input className="input" value={p.seoTitle} placeholder={p.title} onChange={(e) => set('seoTitle', e.target.value)} /></label>
          <label className="field">Description<textarea className="input" rows={2} value={p.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} /></label>
        </section>
      </div>

      <aside className="grid gap-5 lg:sticky lg:top-6">
        <section className="panel grid gap-4">
          <label className="field">Status
            <select className="input" value={p.status} onChange={(e) => set('status', e.target.value as EditorProduct['status'])}>
              <option value="DRAFT">Draft, hidden</option><option value="ACTIVE">Active, on sale</option><option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <button type="button" className="btn h-11" onClick={save} disabled={saving || uploading}>{saving ? 'Saving…' : 'Save product'}</button>
          <div aria-live="polite" className="empty:hidden">
            {state.error && <p className="text-sm font-medium text-bad">{state.error}</p>}
            {state.ok && <p className="text-sm font-medium text-good">{state.ok}</p>}
          </div>
        </section>
        <section className="panel grid gap-4">
          <label className="field">Type<input className="input" list="types" value={p.productType} onChange={(e) => set('productType', e.target.value)} /></label>
          <label className="field">Brand<input className="input" list="vendors" value={p.vendor} onChange={(e) => set('vendor', e.target.value)} /></label>
          <label className="field">Tags, separated by commas<input className="input" value={tags} onChange={(e) => setTags(e.target.value)} /></label>
          <datalist id="types">{types.map((t) => <option key={t} value={t} />)}</datalist>
          <datalist id="vendors">{vendors.map((t) => <option key={t} value={t} />)}</datalist>
        </section>
        <section className="panel grid gap-3">
          <label className="check"><input type="checkbox" checked={p.featured} onChange={(e) => set('featured', e.target.checked)} />Show on home page</label>
          <label className="check"><input type="checkbox" checked={p.taxable} onChange={(e) => set('taxable', e.target.checked)} />Charge tax</label>
          <label className="check"><input type="checkbox" checked={p.requiresShipping} onChange={(e) => set('requiresShipping', e.target.checked)} />Needs shipping</label>
        </section>
      </aside>
    </div>
  );
}
