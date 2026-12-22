import type { z } from 'zod';
import { syncProductSummary } from './catalog';
import { db } from './db';
import { UserError } from './errors';
import type { productInput } from './product-input';

export async function saveProduct(id: string | null, input: z.output<typeof productInput>) {
  const { variants, images, ...fields } = input;
  const clash = await db.product.findUnique({ where: { handle: fields.handle } });
  if (clash && clash.id !== id) throw new UserError(`Another product already uses the address “${fields.handle}”.`);

  return db.$transaction(async (tx) => {
    const product = id ? await tx.product.update({ where: { id }, data: fields }) : await tx.product.create({ data: fields });
    await tx.productImage.deleteMany({ where: { productId: product.id } });
    await tx.productImage.createMany({ data: images.map((image, position) => ({ ...image, position, productId: product.id })) });

    const keep = variants.flatMap((v) => (v.id ? [v.id] : []));
    await tx.variant.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
    for (const [position, { id: variantId, inventoryWas, inventory, ...v }] of variants.entries()) {
      const data = { ...v, position, title: v.options.join(' / ') || 'Default' };
      if (variantId) {
        await tx.variant.update({ where: { id: variantId, productId: product.id }, data: { ...data, inventory: { increment: inventory - inventoryWas } } });
      } else {
        await tx.variant.create({ data: { ...data, inventory, productId: product.id } });
      }
    }
    await syncProductSummary(tx, product.id);
    return product;
  });
}
