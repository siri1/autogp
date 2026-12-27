/** Stock movements: the only place that changes a part's quantity. */
import type { Db } from './db';
import { BusinessError } from './db';

export const stockStatus = (quantity: number, reorderPoint: number) =>
  quantity <= 0 ? 'out-of-stock' : quantity <= reorderPoint ? 'low-stock' : 'in-stock';

export async function moveStock(
  db: Db,
  partId: number,
  delta: number,
  type: string,
  reference: string,
  notes?: string
) {
  const part = await db.part.findUnique({ where: { id: partId } });
  if (!part) throw new BusinessError('Part not found');
  const quantity = part.currentStock + delta;
  if (quantity < 0) {
    throw new BusinessError(`Not enough stock of ${part.partNumber}: ${part.currentStock} on hand`);
  }
  const today = new Date().toISOString().slice(0, 10);
  await db.part.update({
    where: { id: partId },
    data: {
      currentStock: quantity,
      status: stockStatus(quantity, part.reorderPoint),
      ...(type === 'sale' && { lastSold: today }),
      ...(type === 'purchase' && { lastRestocked: today }),
    },
  });
  await db.stockMovement.create({
    data: { partId, partNumber: part.partNumber, partName: part.name, type, quantity: Math.abs(delta), date: today, reference, notes },
  });
  return part;
}
