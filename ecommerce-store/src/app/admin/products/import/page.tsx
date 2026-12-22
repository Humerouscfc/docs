import { importProductsAction } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { requireStaff } from '@/lib/auth';

export const metadata = { title: 'Import products' };

export default async function Import() {
  await requireStaff();
  return (
    <>
      <PageHead title="Import products" back={{ href: '/admin/products', label: 'Products' }} />
      <ActionForm action={importProductsAction} className="panel grid max-w-xl gap-4">
        <p>Use a product CSV exported from Shopify or from this store. Products whose handle already exists are updated, including their stock. The rest are added.</p>
        <p className="text-sm text-muted">Images keep pointing at the addresses in the file. If those will go offline, upload the images here afterwards.</p>
        <input type="file" name="file" accept=".csv,text/csv" required aria-label="CSV file" />
        <Submit className="btn justify-self-start">Import</Submit>
      </ActionForm>
    </>
  );
}
