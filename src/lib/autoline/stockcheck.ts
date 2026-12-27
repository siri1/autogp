/** Stock Checking (Autoline SC): freeze quantities, enter counts, post the differences. */
import type { Db } from './db';
import { BusinessError } from './db';
import { ACC, post } from './ledger';
import { moveStock } from './stock';

export async function generateCheck(db: Db) {
  if (await db.stockCheck.findFirst({ where: { status: 'open' } })) {
    throw new BusinessError('A stock check is already open');
  }
  const parts = await db.part.findMany({ where: { deletedAt: null }, orderBy: { location: 'asc' } });
  if (!parts.length) throw new BusinessError('There are no parts to count');
  return db.stockCheck.create({
    data: { lines: { create: parts.map(p => ({ partId: p.id, frozen: p.currentStock, avgCost: p.costPrice })) } },
  });
}

export async function enterCount(db: Db, lineId: number, counted: number) {
  if (!Number.isInteger(counted) || counted < 0) throw new BusinessError('Count must be a whole number, zero or more');
  const line = await db.stockCheckLine.findUnique({ where: { id: lineId }, include: { check: true } });
  if (!line || line.check.status !== 'open') throw new BusinessError('That stock check is not open');
  await db.stockCheckLine.update({ where: { id: lineId }, data: { counted } });
}

/** Uncounted lines are left alone. Differences are against the frozen quantity. */
export async function updateStock(db: Db, checkId: number) {
  const check = await db.stockCheck.findUnique({ where: { id: checkId }, include: { lines: true } });
  if (!check || check.status !== 'open') throw new BusinessError('That stock check is not open');
  let value = 0;
  for (const line of check.lines) {
    if (line.counted === null || line.counted === line.frozen) continue;
    const difference = line.counted - line.frozen;
    const part = await moveStock(db, line.partId, difference, 'adjustment', `SC-${checkId}`, 'Stock count');
    value += difference * part.costPrice;
  }
  await post(db, 'SC', `SC-${checkId}`, `Stock count ${checkId}`, [
    { account: ACC.STOCK, debit: value },
    { account: ACC.WRITE_OFF, credit: value },
  ]);
  await db.stockCheck.update({ where: { id: checkId }, data: { status: 'updated' } });
}
