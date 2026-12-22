import Link from 'next/link';
import { PageHead, Table } from '@/components/admin';
import { Badge } from '@/components/status';
import { Thumb } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { collectionProductsWhere } from '@/lib/cart';
import { db } from '@/lib/db';

export const metadata = { title: 'Collections' };

export default async function Collections() {
  await requireStaff();
  const collections = await db.collection.findMany({ orderBy: { position: 'asc' } });
  const counts = await Promise.all(collections.map((c) => db.product.count({ where: collectionProductsWhere(c) })));
  return (
    <>
      <PageHead title="Collections"><Link className="btn" href="/admin/collections/new">Add collection</Link></PageHead>
      <Table head={['Collection', 'Filled by', 'Products', '']} empty="No collections yet. They group products for shoppers.">
        {collections.map((c, i) => (
          <tr key={c.id}>
            <td><Link href={`/admin/collections/${c.id}`} className="flex items-center gap-3 font-medium hover:underline"><Thumb src={c.imageUrl} alt="" size={40} />{c.title}</Link></td>
            <td>{c.autoTag ? `Tag “${c.autoTag}”` : 'Hand-picked'}</td>
            <td className="tabular-nums">{counts[i]}</td>
            <td>{!c.published && <Badge>Hidden</Badge>}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
