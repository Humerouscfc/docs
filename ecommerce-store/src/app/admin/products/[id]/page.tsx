import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteProduct } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { ProductEditor, type EditorProduct } from '@/components/product-editor';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';

const blank: EditorProduct = {
  title: '', handle: '', description: '', vendor: '', productType: '', tags: [], status: 'DRAFT', featured: false, taxable: true, requiresShipping: true, seoTitle: '', seoDescription: '', optionNames: [], images: [], variants: [],
};

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const isNew = id === 'new';
  const [product, facets, { created }] = await Promise.all([
    isNew ? null : db.product.findUnique({ where: { id }, include: { images: { orderBy: { position: 'asc' } }, variants: { orderBy: { position: 'asc' } } } }),
    db.product.findMany({ select: { vendor: true, productType: true }, distinct: ['vendor', 'productType'] }),
    searchParams,
  ]);
  if (!isNew && !product) notFound();

  const editor: EditorProduct = product
    ? {
        title: product.title, handle: product.handle, description: product.description, vendor: product.vendor, productType: product.productType, tags: product.tags, status: product.status,
        featured: product.featured, taxable: product.taxable, requiresShipping: product.requiresShipping, seoTitle: product.seoTitle, seoDescription: product.seoDescription, optionNames: product.optionNames,
        images: product.images.map(({ url, alt }) => ({ url, alt })),
        variants: product.variants.map((v) => ({
          id: v.id, options: v.options, sku: v.sku ?? '', barcode: v.barcode, price: v.price, compareAtPrice: v.compareAtPrice, cost: v.cost, weightGrams: v.weightGrams,
          trackInventory: v.trackInventory, allowBackorder: v.allowBackorder, inventory: v.inventory, inventoryWas: v.inventory, imageUrl: v.imageUrl,
        })),
      }
    : blank;

  return (
    <>
      <PageHead title={product?.title ?? 'New product'} back={{ href: '/admin/products', label: 'Products' }}>
        {product?.status === 'ACTIVE' && <Link className="btn-quiet" href={`/products/${product.handle}`}>View in store</Link>}
        {product && <ActionForm action={deleteProduct} confirm={`Delete ${product.title}? Past orders keep their details.`}><input type="hidden" name="id" value={product.id} /><Submit className="btn-quiet text-bad">Delete</Submit></ActionForm>}
      </PageHead>
      {created && <p className="mb-4 font-medium text-good">Product created.</p>}
      <ProductEditor id={product?.id ?? null} product={editor} types={[...new Set(facets.map((f) => f.productType).filter(Boolean))]} vendors={[...new Set(facets.map((f) => f.vendor).filter(Boolean))]} />
    </>
  );
}
