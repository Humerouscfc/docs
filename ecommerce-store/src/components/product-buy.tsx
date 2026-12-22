'use client';

import Link from 'next/link';
import { useState } from 'react';
import { addToCart } from '@/actions/shop';
import { Picture, Price } from './bits';
import { ActionForm, Submit } from './form';

type Option = { id: string; title: string; options: string[]; price: number; was: number | null; limit: number; low: boolean; imageUrl: string | null; sku: string | null };

export function ProductBuy({ title, optionNames, variants, images, currency, children, extra }: {
  title: string;
  optionNames: string[];
  variants: Option[];
  images: { url: string; alt: string }[];
  currency: string;
  /** Heading area, above the price. */
  children: React.ReactNode;
  /** Below the buy button. */
  extra: React.ReactNode;
}) {
  const first = variants.find((v) => v.limit > 0) ?? variants[0];
  const [selected, setSelected] = useState(first.options);
  const [image, setImage] = useState(first.imageUrl ?? images[0]?.url);
  const variant = optionNames.length ? variants.find((v) => v.options.every((o, i) => o === selected[i])) : first;

  const choose = (index: number, value: string) => {
    const wanted = selected.map((v, i) => (i === index ? value : v));
    // If that exact combination does not exist, move to one that does rather than to a dead end.
    const match = variants.find((v) => v.options.every((o, i) => o === wanted[i])) ?? variants.find((v) => v.options[index] === value);
    if (!match) return;
    setSelected(match.options);
    if (match.imageUrl) setImage(match.imageUrl);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
      <div>
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-wash">
          {image && <Picture src={image} alt={images.find((i) => i.url === image)?.alt || title} sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" priority />}
        </div>
        {images.length > 1 && (
          <ul className="mt-3 flex flex-wrap gap-3">
            {images.map((i, n) => (
              <li key={i.url}>
                <button type="button" onClick={() => setImage(i.url)} aria-label={`Show image ${n + 1}`} aria-pressed={image === i.url} className="relative block h-20 w-20 overflow-hidden rounded-lg outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-ink">
                  <Picture src={i.url} alt="" sizes="80px" className="object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        {children}
        <p className="mt-4 text-xl" aria-live="polite">
          {variant ? <Price price={variant.price} was={variant.was} currency={currency} /> : 'Unavailable'}
        </p>
        <ActionForm action={addToCart} className="mt-6" after={<Link href="/cart" className="underline">View cart</Link>}>
          {optionNames.map((name, index) => (
            <fieldset key={name} className="mb-5">
              <legend className="mb-2 text-sm font-medium">{name}: <span className="text-muted">{selected[index]}</span></legend>
              <div className="flex flex-wrap gap-2">
                {[...new Set(variants.map((v) => v.options[index]))].map((value) => {
                  const match = variants.find((v) => v.options.every((o, i) => o === (i === index ? value : selected[i])));
                  return (
                    <button key={value} type="button" aria-pressed={selected[index] === value} onClick={() => choose(index, value)}
                      className={`chip ${!match || match.limit === 0 ? 'text-muted line-through' : ''}`}>
                      {value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <input type="hidden" name="variantId" value={variant?.id ?? ''} />
          <div className="flex gap-3">
            <label>
              <span className="sr-only">Quantity</span>
              <input key={variant?.id} name="quantity" type="number" min={1} max={variant?.limit || 1} defaultValue={1} className="input h-12 w-20 text-center" />
            </label>
            <Submit className="btn h-12 flex-1" disabled={!variant || variant.limit === 0}>{variant?.limit === 0 ? 'Sold out' : 'Add to cart'}</Submit>
          </div>
          {variant?.low && variant.limit > 0 && <p className="mt-3 text-sm font-medium text-sale">Only {variant.limit} left</p>}
        </ActionForm>
        {extra}
      </div>
    </div>
  );
}
