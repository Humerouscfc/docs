import { notFound } from 'next/navigation';
import { deleteContent, saveContent } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { ImageField } from '@/components/image-field';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';

export default async function EditContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const { id } = await params;
  const isNew = id.startsWith('new-');
  const c = isNew ? null : await db.content.findUnique({ where: { id } });
  if (!isNew && !c) notFound();
  const kind = c?.kind ?? (id === 'new-post' ? 'POST' : 'PAGE');
  const post = kind === 'POST';
  return (
    <>
      <PageHead title={c?.title ?? (post ? 'New post' : 'New page')} back={{ href: '/admin/content', label: 'Content' }}>
        {c && <ActionForm action={deleteContent} confirm={`Delete ${c.title}?`}><input type="hidden" name="id" value={c.id} /><Submit className="btn-quiet text-bad">Delete</Submit></ActionForm>}
      </PageHead>
      <ActionForm action={saveContent} className="panel grid max-w-3xl gap-4">
        <input type="hidden" name="id" value={c?.id ?? ''} />
        <input type="hidden" name="kind" value={kind} />
        <label className="field">Title<input name="title" className="input" defaultValue={c?.title} required /></label>
        {post && <label className="field">Summary<textarea name="excerpt" rows={2} className="input" defaultValue={c?.excerpt} /></label>}
        <label className="field"><span>Text <span className="text-muted">(Markdown)</span></span><textarea name="body" rows={16} className="input font-mono text-sm" defaultValue={c?.body} /></label>
        {post && (
          <>
            <ImageField name="imageUrl" label="Cover image" value={c?.imageUrl} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">Author<input name="author" className="input" defaultValue={c?.author ?? user.name} /></label>
              <label className="field">Publish on<input name="publishedAt" type="date" className="input" defaultValue={(c?.publishedAt ?? new Date()).toISOString().slice(0, 10)} /></label>
            </div>
          </>
        )}
        <label className="field">Address<input name="handle" className="input" defaultValue={c?.handle} placeholder="Made from the title" /></label>
        <label className="field">Search engine description<input name="seoDescription" className="input" defaultValue={c?.seoDescription} /></label>
        <label className="check"><input type="checkbox" name="published" defaultChecked={c?.published} />Published</label>
        <Submit className="btn justify-self-start">Save</Submit>
      </ActionForm>
    </>
  );
}
