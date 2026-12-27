/**
 * Purchase Control (Autoline PC) and the supplier side of the Purchase Ledger:
 * suggested order, order, receipt (stock and goods-not-invoiced), invoice
 * verification (with price variance), payment.
 */
import type { Db } from './db';
import { BusinessError, round2 } from './db';
import { ACC, assertPeriodOpen, post } from './ledger';
import { moveStock } from './stock';

const VAT_RATE = 0.14;

/** Order quantity = max + customer backorders - on order - stock. */
export async function suggestedOrder(db: Db) {
  const parts = await db.part.findMany({
    where: { deletedAt: null },
    include: {
      supplier: true,
      purchaseLines: { where: { order: { status: 'O' } } },
      wipLines: { where: { progress: 'S', invStatus: { not: 'X' } } },
    },
  });
  return parts.flatMap(part => {
    const onOrder = part.purchaseLines.reduce((s, l) => s + l.quantity, 0);
    const backorder = part.wipLines.reduce((s, l) => s + l.quantity, 0);
    const free = part.currentStock + onOrder - backorder;
    if (free > part.reorderPoint) return [];
    const quantity = Math.ceil(Math.max(part.maximumStock, part.reorderPoint + 1) - free);
    return quantity > 0
      ? [{ partId: part.id, partNumber: part.partNumber, name: part.name, supplierId: part.supplierId,
           supplierName: part.supplier.name, stock: part.currentStock, onOrder, backorder, quantity, costPrice: part.costPrice }]
      : [];
  });
}

export async function createOrder(db: Db, input: {
  supplierId: number; lines: Array<{ partId: number; quantity: number; costPrice?: number }>;
}) {
  if (!input.lines?.length) throw new BusinessError('An order needs at least one line');
  if (!(await db.supplier.findUnique({ where: { id: input.supplierId } }))) {
    throw new BusinessError('Supplier not found');
  }
  const last = await db.purchaseOrder.aggregate({ _max: { id: true } });
  const poNumber = `PO-${new Date().getFullYear()}-${String((last._max.id ?? 0) + 1).padStart(4, '0')}`;

  const lines = [];
  for (const line of input.lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) throw new BusinessError('Order quantities must be whole numbers');
    const part = await db.part.findUnique({
      where: { id: line.partId },
      include: { wipLines: { where: { progress: 'S', invStatus: { not: 'X' }, purchaseLine: { none: {} } }, orderBy: { id: 'asc' } } },
    });
    if (!part) throw new BusinessError('Part not found');
    lines.push({
      partId: part.id,
      quantity: line.quantity,
      costPrice: line.costPrice ?? part.costPrice,
      // the oldest waiting job line is reserved when the goods arrive
      wipLineId: part.wipLines.find(w => w.quantity <= line.quantity)?.id,
    });
  }
  return db.purchaseOrder.create({ data: { poNumber, supplierId: input.supplierId, lines: { create: lines } } });
}

export async function receiveOrder(db: Db, orderId: number) {
  const order = await db.purchaseOrder.findUnique({ where: { id: orderId }, include: { lines: true } });
  if (!order) throw new BusinessError('Order not found');
  if (order.status !== 'O') throw new BusinessError(`${order.poNumber} has already been received`);
  await assertPeriodOpen(db);

  let value = 0;
  for (const line of order.lines) {
    const part = await db.part.findUniqueOrThrow({ where: { id: line.partId } });
    // weighted average cost
    const quantity = part.currentStock + line.quantity;
    const average = (part.currentStock * part.costPrice + line.quantity * line.costPrice) / quantity;
    await db.part.update({ where: { id: part.id }, data: { costPrice: Math.round(average * 10000) / 10000 } });
    await moveStock(db, part.id, line.quantity, 'purchase', order.poNumber);
    value += line.quantity * line.costPrice;
    if (line.wipLineId) {
      await db.wipLine.updateMany({ where: { id: line.wipLineId, progress: 'S' }, data: { progress: 'R' } });
    }
  }
  await post(db, 'PC', order.poNumber, `Goods received ${order.poNumber}`, [
    { account: ACC.STOCK, debit: value },
    { account: ACC.GIS, credit: value },
  ]);
  await db.purchaseOrder.update({ where: { id: orderId }, data: { status: 'R', receivedAt: new Date() } });
}

export async function verifyInvoice(db: Db, input: { orderId: number; reference: string; net: number; vat?: number }) {
  const order = await db.purchaseOrder.findUnique({ where: { id: input.orderId }, include: { lines: true } });
  if (!order) throw new BusinessError('Order not found');
  if (order.status !== 'R') throw new BusinessError('Only received, unverified orders can be verified');
  if (!input.reference?.trim()) throw new BusinessError('Supplier invoice number is required');
  const net = round2(Number(input.net));
  if (!(net > 0)) throw new BusinessError('Net amount must be greater than zero');

  const received = round2(order.lines.reduce((s, l) => s + l.quantity * l.costPrice, 0));
  const vat = round2(input.vat ?? net * VAT_RATE);
  const variance = round2(net - received);
  await db.supplierInvoice.create({
    data: {
      supplierId: order.supplierId, orderId: order.id, reference: input.reference.trim(),
      net, vat, total: round2(net + vat), variance,
    },
  });
  await post(db, 'PC', `PI-${order.poNumber}`, `Supplier invoice ${input.reference}`, [
    { account: ACC.GIS, debit: received },
    { account: ACC.PRICE_VARIANCE, debit: variance },
    { account: ACC.VAT_IN, debit: vat },
    { account: ACC.CREDITORS, credit: round2(net + vat) },
  ]);
  await db.purchaseOrder.update({ where: { id: order.id }, data: { status: 'X' } });
  await db.supplier.update({ where: { id: order.supplierId }, data: { totalPurchases: { increment: net } } });
}

export async function paySupplierInvoice(db: Db, invoiceId: number, method = 'bank', date = new Date()) {
  const invoice = await db.supplierInvoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new BusinessError('Supplier invoice not found');
  if (invoice.status === 'P') throw new BusinessError('Invoice is already paid');
  await post(db, 'PL', `PP-${invoice.id}`, `Payment of ${invoice.reference}`, [
    { account: ACC.CREDITORS, debit: invoice.total },
    { account: /cash/i.test(method) ? ACC.CASH : ACC.BANK, credit: invoice.total },
  ], date);
  await db.supplierInvoice.update({ where: { id: invoiceId }, data: { status: 'P', paidAt: date } });
}
