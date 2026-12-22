import { notFound } from 'next/navigation';
import { deleteCollection, saveCollection } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { ImageField } from '@/components/image-field';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';

export default async function EditCollection({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const [collection, products] = await Promise.all([
    id === 'new' ? null : db.collection.findUnique({ where: { id }, include: { products: true } }),
    db.product.findMany({ where: { status: { not: 'ARCHIVED' } }, orderBy: { title: 'asc' }, select: { id: true, title: true } }),
  ]);
  if (id !== 'new' && !collection) notFound();
  const chosen = new Set(collection?.products.map((p) => p.productId));
  return (
    <>
      <PageHead title={collection?.title ?? 'New collection'} back={{ href: '/admin/collections', label: 'Collections' }}>
        {collection && <ActionForm action={deleteCollection} confirm={`Delete ${collection.title}? Its products stay in the store.`}><input type="hidden" name="id" value={collection.id} /><Submit className="btn-quiet text-bad">Delete</Submit></ActionForm>}
      </PageHead>
      <ActionForm action={saveCollection} className="grid max-w-3xl grid-cols-1 gap-5">
        <input type="hidden" name="id" value={collection?.id ?? ''} />
        <section className="panel grid gap-4">
          <label className="field">Title<input name="title" className="input" defaultValue={collection?.title} required /></label>
          <label className="field">Description<textarea name="description" rows={3} className="input" defaultValue={collection?.description} /></label>
          <ImageField name="imageUrl" label="Image" value={collection?.imageUrl} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field">Address<input name="handle" className="input" defaultValue={collection?.handle} placeholder="Made from the title" /></label>
            <label className="field">Order in menu<input name="position" type="number" className="input" defaultValue={collection?.position ?? 0} /></label>
          </div>
          <label className="check"><input type="checkbox" name="published" defaultChecked={collection?.published ?? true} />Show in the store</label>
        </section>
        <section className="panel grid gap-4">
          <h2 className="text-base">Products</h2>
          <label className="field">Add every product with this tag<input name="autoTag" className="input" defaultValue={collection?.autoTag ?? ''} placeholder="Optional" /></label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">And these products</legend>
            <div className="grid max-h-80 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
              {products.map((p) => <label key={p.id} className="check text-sm"><input type="checkbox" name="productId" value={p.id} defaultChecked={chosen.has(p.id)} />{p.title}</label>)}
            </div>
          </fieldset>
        </section>
        <Submit className="btn justify-self-start">Save collection</Submit>
      </ActionForm>
    </>
  );
}
