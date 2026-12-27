/**
 * Balances that existed before the books started here. Each is posted against
 * Capital. Customer and supplier items stay open documents, so they are paid
 * off with the normal receipt and bill screens.
 */
import { CHART_OF_ACCOUNTS, CONTROL_ACCOUNTS, OPENING_PREFIX } from '@/lib/chart-of-accounts';
import type { Db } from './db';
import { BusinessError, round2 } from './db';
import { ACC, periodOf, post } from './ledger';

/** Accounts that take a single opening figure. Control accounts have their own lists. */
export const OPENING_ACCOUNTS = CHART_OF_ACCOUNTS.filter(
  a => ['asset', 'liability', 'equity'].includes(a.type)
    && !CONTROL_ACCOUNTS.includes(a.code)
    && a.code !== ACC.CAPITAL && a.code !== '13'
    && !CHART_OF_ACCOUNTS.some(c => c.parentCode === a.code),
).sort((a, b) => a.code.localeCompare(b.code));

const day = (date: Date) => date.toISOString().slice(0, 10);

function validDay(value: unknown, label: string): Date {
  const date = new Date(String(value));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(date.getTime())) {
    throw new BusinessError(`${label} is not a valid date`);
  }
  return date;
}

function startDate(value: unknown): Date {
  const date = validDay(value, 'Opening date');
  if (date.getTime() > Date.now()) throw new BusinessError('The opening date cannot be in the future');
  return date;
}

function positive(value: unknown): number {
  const amount = round2(Number(value));
  if (!(amount > 0)) throw new BusinessError('Amount must be greater than zero');
  return amount;
}

/** The date of the original entry, or today if that month has since been closed. */
async function reversalDate(db: Db, reference: string) {
  const original = await db.posting.findFirst({ where: { reference }, orderBy: { id: 'desc' } });
  if (!original) return new Date();
  const closed = await db.accountingPeriod.findUnique({ where: { period: periodOf(original.date) } });
  return closed ? new Date() : original.date;
}

/** Net debit already entered for each single-figure account. */
async function accountFigures(db: Db) {
  const rows = await db.posting.findMany({ where: { module: 'GL', reference: { startsWith: OPENING_PREFIX } } });
  const net = new Map<string, number>();
  for (const r of rows) {
    if (r.account === ACC.CAPITAL) continue;
    net.set(r.account, round2((net.get(r.account) ?? 0) + Number(r.debit) - Number(r.credit)));
  }
  return net;
}

export async function openingView(db: Db) {
  const net = await accountFigures(db);
  const parts = await db.part.findMany({ where: { deletedAt: null } });
  return {
    accounts: OPENING_ACCOUNTS.map(a => ({
      code: a.code,
      name: a.name,
      amount: (a.type === 'asset' ? 1 : -1) * (net.get(a.code) ?? 0) || 0,
    })),
    stockValue: round2(parts.reduce((s, p) => s + p.currentStock * p.costPrice, 0)),
  };
}

export async function addCustomerBalance(db: Db, input: {
  customerId: number; reference: string; amount: number; invoiceDate: string; dueDate: string; asOf: string;
}) {
  const asOf = startDate(input.asOf);
  const issuedAt = validDay(input.invoiceDate, 'Invoice date');
  const dueDate = validDay(input.dueDate, 'Due date');
  if (issuedAt > asOf) throw new BusinessError('The invoice date is after the opening date; raise it as a normal invoice');
  const amount = positive(input.amount);
  const reference = input.reference?.trim();
  if (!reference) throw new BusinessError('Invoice number is required');
  const customer = await db.customer.findUnique({ where: { id: Number(input.customerId) } });
  if (!customer) throw new BusinessError('Choose a customer');

  const invoiceNumber = `${OPENING_PREFIX}${customer.id}-${reference}`;
  if (await db.invoice.findUnique({ where: { invoiceNumber } })) {
    throw new BusinessError(`Invoice ${reference} is already entered for ${customer.name}`);
  }
  // an invoice needs a job; this one is hidden from job lists
  const job = await db.job.create({
    data: {
      jobNumber: invoiceNumber, customerId: customer.id, customerName: customer.name, vehiclePlate: '',
      startDate: day(issuedAt), estimatedCompletionDate: day(issuedAt), status: 'opening',
      subtotal: amount, total: amount, deletedAt: new Date(),
    },
  });
  const invoice = await db.invoice.create({
    data: {
      invoiceNumber, jobId: job.id, jobNumber: reference, customerId: customer.id, customerName: customer.name,
      subtotal: amount, total: amount, issuedAt, dueDate, notes: 'Opening balance',
    },
  });
  await db.job.update({ where: { id: job.id }, data: { invoiceId: invoice.id } });
  await post(db, 'SL', invoiceNumber, `Opening balance ${customer.name} ${reference}`, [
    { account: ACC.DEBTORS, debit: amount },
    { account: ACC.CAPITAL, credit: amount },
  ], asOf);
}

export async function removeCustomerBalance(db: Db, input: { invoiceId: number }) {
  const invoice = await db.invoice.findUnique({ where: { id: Number(input.invoiceId) }, include: { payments: true } });
  if (!invoice || !invoice.invoiceNumber.startsWith(OPENING_PREFIX)) throw new BusinessError('Opening balance not found');
  if (invoice.payments.length) throw new BusinessError('Money has already been received against it');
  const amount = Number(invoice.total);
  await post(db, 'SL', `${invoice.invoiceNumber}-REV`, `Removed opening balance ${invoice.invoiceNumber}`, [
    { account: ACC.DEBTORS, credit: amount },
    { account: ACC.CAPITAL, debit: amount },
  ], await reversalDate(db, invoice.invoiceNumber));
  await db.invoice.delete({ where: { id: invoice.id } });
  await db.job.delete({ where: { id: invoice.jobId } });
}

export async function addSupplierBalance(db: Db, input: {
  vendorName: string; reference: string; amount: number; invoiceDate: string; dueDate: string; asOf: string;
}) {
  const asOf = startDate(input.asOf);
  const issuedAt = validDay(input.invoiceDate, 'Invoice date');
  validDay(input.dueDate, 'Due date');
  if (issuedAt > asOf) throw new BusinessError('The invoice date is after the opening date; enter it as a normal bill');
  const amount = positive(input.amount);
  const vendorName = input.vendorName?.trim();
  const reference = input.reference?.trim();
  if (!vendorName || !reference) throw new BusinessError('Supplier and invoice number are required');
  const description = `Opening balance ${reference}`;
  if (await db.vendorBill.findFirst({ where: { vendorName, description } })) {
    throw new BusinessError(`Invoice ${reference} is already entered for ${vendorName}`);
  }
  const billNumber = `${OPENING_PREFIX}S-${Date.now().toString(36).toUpperCase()}`;
  await db.vendorBill.create({
    data: {
      billNumber, vendorName, date: input.invoiceDate, dueDate: input.dueDate,
      category: 'opening_balance', description, subtotal: amount, total: amount,
    },
  });
  await post(db, 'PL', billNumber, `${description} — ${vendorName}`, [
    { account: ACC.CAPITAL, debit: amount },
    { account: ACC.CREDITORS, credit: amount },
  ], asOf);
}

export async function removeSupplierBalance(db: Db, input: { billId: number }) {
  const bill = await db.vendorBill.findUnique({ where: { id: Number(input.billId) } });
  if (!bill || bill.category !== 'opening_balance') throw new BusinessError('Opening balance not found');
  if (bill.amountPaid > 0) throw new BusinessError('A payment has already been made against it');
  await post(db, 'PL', `${bill.billNumber}-REV`, `Removed ${bill.description} — ${bill.vendorName}`, [
    { account: ACC.CREDITORS, debit: bill.total },
    { account: ACC.CAPITAL, credit: bill.total },
  ], await reversalDate(db, bill.billNumber));
  await db.vendorBill.delete({ where: { id: bill.id } });
}

/** Set one account's opening figure; saving again posts only the difference. */
export async function setAccountBalance(db: Db, input: { accountCode: string; amount: number; asOf: string }) {
  const account = OPENING_ACCOUNTS.find(a => a.code === input.accountCode);
  if (!account) throw new BusinessError('That account cannot take an opening figure');
  const amount = round2(Number(input.amount));
  if (!Number.isFinite(amount)) throw new BusinessError('Enter an amount');
  const asOf = startDate(input.asOf);
  const target = (account.type === 'asset' ? 1 : -1) * amount;
  const difference = round2(target - ((await accountFigures(db)).get(account.code) ?? 0));
  await post(db, 'GL', `${OPENING_PREFIX}${account.code}`, `Opening balance ${account.code} ${account.name}`, [
    { account: account.code, debit: difference },
    { account: ACC.CAPITAL, credit: difference },
  ], asOf);
}
