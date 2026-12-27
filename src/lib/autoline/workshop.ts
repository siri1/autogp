/**
 * Point of Sale (Autoline SO): one job number collects parts and labour lines.
 * A part line has a progress status (P pick, S backorder, R reserved, X issued)
 * and an invoice status (I to invoice, H held, X invoiced). Labour: B booked,
 * C complete.
 */
import type { Db } from './db';
import { BusinessError, round2 } from './db';
import { ACC, assertPeriodOpen, collectSubledgers, post } from './ledger';
import { moveStock } from './stock';

const VAT_RATE = 0.14;

async function openJob(db: Db, jobId: number) {
  const job = await db.job.findUnique({ where: { id: jobId }, include: { invoice: true, wipLines: true } });
  if (!job) throw new BusinessError('Job not found');
  if (job.invoice || job.status === 'cancelled') {
    throw new BusinessError(`Job ${job.jobNumber} is closed`);
  }
  return job;
}

async function openLine(db: Db, lineId: number) {
  const line = await db.wipLine.findUnique({ where: { id: lineId }, include: { job: true, part: true } });
  if (!line) throw new BusinessError('Line not found');
  if (line.invStatus === 'X') throw new BusinessError('Line is already invoiced');
  return line;
}

export async function createJob(db: Db, input: {
  customerId: number; vehiclePlate: string; vehicleMake?: string; vehicleModel?: string; notes?: string;
}) {
  const customer = await db.customer.findUnique({ where: { id: input.customerId } });
  if (!customer) throw new BusinessError('Customer not found');
  const plate = input.vehiclePlate?.trim().toUpperCase();
  if (!plate) throw new BusinessError('Vehicle plate is required');
  const vehicle = await db.vehicle.findUnique({ where: { plate } });
  const today = new Date().toISOString().slice(0, 10);

  const prefix = `WIP-${today.slice(0, 4)}-`;
  const taken = await db.job.findMany({ where: { jobNumber: { startsWith: prefix } }, select: { jobNumber: true } });
  const next = taken.reduce((max, j) => Math.max(max, Number(j.jobNumber.slice(prefix.length)) || 0), 0) + 1;

  return db.job.create({
    data: {
      jobNumber: `${prefix}${String(next).padStart(4, '0')}`,
      customerId: customer.id,
      customerName: customer.name,
      vehicleId: vehicle?.id,
      vehicleMake: input.vehicleMake || vehicle?.make || '',
      vehicleModel: input.vehicleModel || vehicle?.model || '',
      vehiclePlate: plate,
      startDate: today,
      estimatedCompletionDate: today,
      status: 'in-progress',
      notes: input.notes,
    },
  });
}

export async function addLine(db: Db, input: {
  jobId: number; type: 'part' | 'labour'; partId?: number; description?: string; quantity: number; unitPrice?: number;
}) {
  await openJob(db, input.jobId);
  const quantity = Number(input.quantity);
  if (!(quantity > 0)) throw new BusinessError('Quantity must be greater than zero');

  if (input.type === 'part') {
    if (!Number.isInteger(quantity)) throw new BusinessError('Part quantity must be a whole number');
    const part = await db.part.findUnique({ where: { id: Number(input.partId) } });
    if (!part) throw new BusinessError('Part not found');
    return db.wipLine.create({
      data: {
        jobId: input.jobId,
        type: 'part',
        partId: part.id,
        description: `${part.partNumber} ${part.name}`,
        quantity,
        unitPrice: input.unitPrice ?? part.sellPrice,
        unitCost: part.costPrice,
        progress: part.currentStock >= quantity ? 'P' : 'S',
      },
    });
  }
  if (!input.description?.trim()) throw new BusinessError('Description is required');
  if (!(Number(input.unitPrice) >= 0)) throw new BusinessError('Hourly rate is required');
  return db.wipLine.create({
    data: {
      jobId: input.jobId,
      type: 'labour',
      description: input.description.trim(),
      quantity,
      unitPrice: Number(input.unitPrice),
      progress: 'B',
    },
  });
}

/** Requisition: the part leaves stock and sits in work in progress. */
export async function issueLine(db: Db, lineId: number) {
  const line = await openLine(db, lineId);
  if (line.type !== 'part' || !line.partId) throw new BusinessError('Only part lines can be issued');
  if (line.progress === 'X') throw new BusinessError('Line is already issued');
  const part = await moveStock(db, line.partId, -line.quantity, 'sale', line.job.jobNumber, 'Issued to job');
  await db.wipLine.update({ where: { id: lineId }, data: { progress: 'X', unitCost: part.costPrice } });
  await post(db, 'SO', `${line.job.jobNumber}-L${lineId}`, `Issue ${part.partNumber} to ${line.job.jobNumber}`, [
    { account: ACC.WIP, debit: line.quantity * part.costPrice },
    { account: ACC.STOCK, credit: line.quantity * part.costPrice },
  ]);
}

export async function completeLine(db: Db, lineId: number) {
  const line = await openLine(db, lineId);
  if (line.type !== 'labour') throw new BusinessError('Only labour lines can be completed');
  await db.wipLine.update({ where: { id: lineId }, data: { progress: 'C' } });
}

export async function holdLine(db: Db, lineId: number, held: boolean) {
  await openLine(db, lineId);
  await db.wipLine.update({ where: { id: lineId }, data: { invStatus: held ? 'H' : 'I' } });
}

export async function removeLine(db: Db, lineId: number) {
  const line = await openLine(db, lineId);
  if (line.type === 'part' && line.progress === 'X' && line.partId) {
    await moveStock(db, line.partId, line.quantity, 'return', line.job.jobNumber, 'Returned from job');
    await post(db, 'SO', `${line.job.jobNumber}-L${lineId}-RET`, `Return from ${line.job.jobNumber}`, [
      { account: ACC.STOCK, debit: line.quantity * line.unitCost },
      { account: ACC.WIP, credit: line.quantity * line.unitCost },
    ]);
  }
  await db.wipLine.delete({ where: { id: lineId } });
}

export async function invoiceJob(db: Db, jobId: number) {
  const job = await openJob(db, jobId);
  await assertPeriodOpen(db);
  const due = job.wipLines.filter(l => l.invStatus === 'I');
  if (!due.length) throw new BusinessError('There are no lines to invoice');
  const notReady = due.filter(l => (l.type === 'part' ? l.progress !== 'X' : l.progress !== 'C'));
  if (notReady.length) {
    throw new BusinessError(`Issue or complete (or hold) these lines first: ${notReady.map(l => l.description).join(', ')}`);
  }
  const held = job.wipLines.filter(l => l.invStatus === 'H' && l.progress === 'X');
  if (held.length) {
    // one invoice per job: a held, issued part would be stranded in WIP
    throw new BusinessError(`Return or release held issued parts first: ${held.map(l => l.description).join(', ')}`);
  }

  const subtotal = round2(due.reduce((s, l) => s + l.quantity * l.unitPrice, 0));
  const vat = round2(subtotal * VAT_RATE);
  const total = round2(subtotal + vat);
  const today = new Date();
  const customer = await db.customer.findUnique({ where: { id: job.customerId } });

  const invoice = await db.invoice.create({
    data: {
      invoiceNumber: `INV-${job.jobNumber}`,
      jobId,
      jobNumber: job.jobNumber,
      customerId: job.customerId,
      customerName: job.customerName || customer?.name || '',
      vehicleReg: job.vehiclePlate,
      subtotal,
      taxAmount: vat,
      total,
      dueDate: new Date(today.getTime() + (customer?.paymentTermsDays ?? 30) * 86400000),
    },
  });
  await db.wipLine.updateMany({ where: { id: { in: due.map(l => l.id) } }, data: { invStatus: 'X' } });
  await db.job.update({
    where: { id: jobId },
    data: {
      status: 'invoiced',
      cardStatus: 'INVOICED',
      actualCompletionDate: today.toISOString().slice(0, 10),
      invoiceId: invoice.id,
      subtotal,
      vatAmount: vat,
      total,
      items: due.map(l => ({
        id: l.id, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice,
        isLabor: l.type === 'labour', total: round2(l.quantity * l.unitPrice),
      })),
    },
  });
  await db.appointment.updateMany({ where: { jobCardId: jobId }, data: { status: 'FATURADO' } });
  await collectSubledgers(db);
  return invoice;
}

/** Take payment against an invoiced job. */
export async function payInvoice(db: Db, input: { invoiceId: number; amount: number; method: string; date?: string; reference?: string }) {
  const invoice = await db.invoice.findUnique({ where: { id: input.invoiceId }, include: { payments: true } });
  if (!invoice || invoice.status === 'CANCELLED') throw new BusinessError('Invoice not found');
  const paid = invoice.payments.filter(p => !p.deletedAt).reduce((s, p) => s + Number(p.amount), 0);
  const balance = round2(Number(invoice.total) - paid);
  const amount = round2(Number(input.amount));
  if (!(amount > 0) || amount > balance) {
    throw new BusinessError(`Amount must be between 0 and the balance of ${balance}`);
  }
  const paymentDate = input.date ? new Date(input.date) : new Date();
  if (Number.isNaN(paymentDate.getTime()) || paymentDate.getTime() > Date.now() + 86_400_000) {
    throw new BusinessError('Payment date is not valid');
  }
  await assertPeriodOpen(db, paymentDate);
  const stamp = `${Date.now()}-${invoice.id}`;
  await db.payment.create({
    data: {
      paymentNumber: `PAY-${stamp}`,
      receiptNumber: `REC-${stamp}`,
      invoiceId: invoice.id,
      customerId: invoice.customerId,
      amount,
      paymentDate,
      method: input.method,
      reference: input.reference || null,
    },
  });
  const settled = amount === balance;
  await db.invoice.update({
    where: { id: invoice.id },
    data: { status: settled ? 'PAID' : 'PARTIAL_PAYMENT', ...(settled && { paidAt: new Date() }), paymentMethod: input.method },
  });
  await db.job.update({ where: { id: invoice.jobId }, data: { paymentStatus: settled ? 'paid' : 'partial' } });
  if (invoice.status === 'POSTED_TO_ACCOUNT') {
    await db.customer.update({ where: { id: invoice.customerId }, data: { currentBalance: { decrement: amount } } });
  }
  if (settled) {
    await db.agedDebt.updateMany({ where: { invoiceId: invoice.id }, data: { status: 'SETTLED' } });
    await db.appointment.updateMany({ where: { jobCardId: invoice.jobId }, data: { status: 'PAGO' } });
  }
  await collectSubledgers(db);
}
