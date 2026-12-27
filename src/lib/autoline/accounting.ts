/**
 * Everything the Accounting screen reads and writes, on top of the same posting
 * buffer the Workshop Ledger uses, so there is only one set of books.
 */
import {
  BILL_CATEGORY_ACCOUNT_MAP,
  CHART_OF_ACCOUNTS,
  CONTROL_ACCOUNTS,
  OPENING_PREFIX,
  type BillCategory,
} from '@/lib/chart-of-accounts';
import type { Db } from './db';
import { BusinessError, round2 } from './db';
import { ACC, closePeriod, collectSubledgers, periodOf, post, processDaybook } from './ledger';
import { openingView } from './opening';
import { paySupplierInvoice } from './purchasing';
import { payInvoice } from './workshop';

const VAT_RATE = 0.14;
const EQUITY_RESULT = '13';
const SOURCE: Record<string, string> = {
  SL: 'Sales', PL: 'Payables', PC: 'Purchasing', SC: 'Stock', SO: 'Workshop',
  SM: 'Stock', NL: 'Ledger', GL: 'Manual journal', CL: 'Period closing',
};

const account = (code: string) => CHART_OF_ACCOUNTS.find(a => a.code === code);
const day = (date: Date) => date.toISOString().slice(0, 10);
const today = () => day(new Date());

function validDay(value: unknown, label: string): Date {
  const date = new Date(String(value));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(date.getTime())) {
    throw new BusinessError(`${label} is not a valid date`);
  }
  return date;
}

async function transactions(db: Db) {
  const postings = await db.posting.findMany({ orderBy: { id: 'asc' } });
  const groups = new Map<string, typeof postings>();
  for (const p of postings) {
    const key = `${p.module}|${p.reference}|${day(p.date)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()]
    .map(rows => ({
      id: rows[0].id,
      date: day(rows[0].date),
      reference: rows[0].reference,
      description: rows[0].description,
      entries: rows.map(r => ({
        accountCode: r.account,
        accountName: account(r.account)?.name ?? 'Unknown account',
        debit: Number(r.debit),
        credit: Number(r.credit),
      })),
      totalDebit: round2(rows.reduce((s, r) => s + Number(r.debit), 0)),
      totalCredit: round2(rows.reduce((s, r) => s + Number(r.credit), 0)),
      // withheld lines never reach the ledger
      status: rows.some(r => r.status === 'W') ? 'draft' : 'posted',
      createdBy: SOURCE[rows[0].module] ?? rows[0].module,
      closing: rows[0].module === 'CL',
    }))
    .reverse();
}

async function customerInvoices(db: Db) {
  const rows = await db.invoice.findMany({
    where: { deletedAt: null, status: { not: 'CANCELLED' } },
    include: { customer: true, payments: { where: { deletedAt: null }, orderBy: { paymentDate: 'asc' } } },
    orderBy: { issuedAt: 'desc' },
  });
  return rows.map(inv => {
    const total = Number(inv.total);
    const amountPaid = round2(inv.payments.reduce((s, p) => s + Number(p.amount), 0));
    const balance = Math.max(0, round2(total - amountPaid));
    const due = day(inv.dueDate ?? new Date(inv.issuedAt.getTime() + inv.customer.paymentTermsDays * 86_400_000));
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      date: day(inv.issuedAt),
      dueDate: due,
      customerId: inv.customerId,
      customerName: inv.customerName || inv.customer.name,
      customerEmail: inv.customer.email,
      subtotal: Number(inv.subtotal),
      vatAmount: Number(inv.taxAmount),
      total,
      amountPaid,
      balance,
      status: balance <= 0 ? 'paid' : due < today() ? 'overdue' : amountPaid > 0 ? 'partially_paid' : 'sent',
      jobNumber: inv.jobNumber || undefined,
      items: [],
      payments: inv.payments.map(p => ({
        id: p.id,
        invoiceId: inv.id,
        date: day(p.paymentDate),
        amount: Number(p.amount),
        method: p.method,
        reference: p.reference ?? p.receiptNumber,
      })),
    };
  });
}

const billStatus = (balance: number, paid: number, due: string) =>
  balance <= 0 ? 'paid' : due < today() ? 'overdue' : paid > 0 ? 'partially_paid' : 'pending';

/** Expense bills plus the supplier invoices verified in Purchasing. */
async function vendorBills(db: Db) {
  const expenses = await db.vendorBill.findMany({ orderBy: { id: 'desc' } });
  const supplier = await db.supplierInvoice.findMany({ include: { supplier: true, order: true }, orderBy: { id: 'desc' } });
  return [
    ...supplier.map(s => {
      const paid = s.status === 'P' ? s.total : 0;
      const due = day(new Date(s.issuedAt.getTime() + 30 * 86_400_000));
      return {
        source: 'purchase', id: s.id, billNumber: s.reference, vendorName: s.supplier.name,
        date: day(s.issuedAt), dueDate: due, category: 'parts_purchase', expenseAccountCode: ACC.STOCK,
        description: `Order ${s.order.poNumber}`, subtotal: s.net, vatAmount: s.vat, total: s.total,
        amountPaid: paid, balance: round2(s.total - paid), status: billStatus(round2(s.total - paid), paid, due), payments: [],
      };
    }),
    ...expenses.map(b => {
      const balance = round2(b.total - b.amountPaid);
      return {
        source: 'expense', id: b.id, billNumber: b.billNumber, vendorName: b.vendorName,
        date: b.date, dueDate: b.dueDate, category: b.category,
        expenseAccountCode: BILL_CATEGORY_ACCOUNT_MAP[b.category as BillCategory],
        description: b.description, subtotal: b.subtotal, vatAmount: b.vat, total: b.total,
        amountPaid: b.amountPaid, balance, status: billStatus(balance, b.amountPaid, b.dueDate), payments: [],
      };
    }),
  ];
}

async function customerProfiles(db: Db) {
  const accounts = await db.customer.findMany({ orderBy: { name: 'asc' } });
  // CRM records share their id with the account
  const crm = new Map((await db.cRMCustomer.findMany()).map(c => [c.id, c]));
  return accounts.map(a => {
    const c = crm.get(a.id);
    return {
      id: a.id,
      name: a.name,
      email: a.email,
      phone: c?.phone ?? '',
      address: [c?.address, c?.city].filter(Boolean).join(', '),
      taxId: c?.vatNumber ?? '',
      creditLimit: Number(a.creditLimit),
      accountOpenDate: day(a.createdAt),
    };
  });
}

export async function accountingView(db: Db) {
  await collectSubledgers(db);
  // one at a time: they share the transaction's single connection
  return {
    transactions: await transactions(db),
    invoices: await customerInvoices(db),
    bills: await vendorBills(db),
    customers: await customerProfiles(db),
    opening: await openingView(db),
    closedPeriods: (await db.accountingPeriod.findMany({ orderBy: { period: 'desc' } })).map(p => p.period),
  };
}

export async function addJournal(db: Db, input: {
  date: string; reference: string; description: string;
  entries: { accountCode: string; debit: number; credit: number }[];
}) {
  const reference = input.reference?.trim();
  if (!reference || !input.description?.trim()) throw new BusinessError('Reference and description are required');
  if (reference.startsWith(OPENING_PREFIX)) throw new BusinessError(`References starting ${OPENING_PREFIX} are kept for opening balances`);
  if (await db.posting.findFirst({ where: { module: 'GL', reference } })) {
    throw new BusinessError(`Journal ${reference} already exists`);
  }
  const lines = (input.entries ?? []).map(e => {
    const debit = Number(e.debit) || 0;
    const credit = Number(e.credit) || 0;
    if (!account(e.accountCode)) throw new BusinessError('Every line needs an account');
    if (CHART_OF_ACCOUNTS.some(a => a.parentCode === e.accountCode)) {
      throw new BusinessError(`${e.accountCode} is a heading account; post to one of its sub-accounts`);
    }
    if (CONTROL_ACCOUNTS.includes(e.accountCode)) {
      throw new BusinessError(`${e.accountCode} is a control account; it is posted by its own module`);
    }
    if (debit < 0 || credit < 0) throw new BusinessError('Amounts cannot be negative');
    return { account: e.accountCode, debit, credit };
  });
  if (lines.filter(l => l.debit || l.credit).length < 2) throw new BusinessError('A journal needs at least two lines');
  await post(db, 'GL', reference, input.description.trim(), lines, validDay(input.date, 'Journal date'));
}

/** Money from a customer: against one invoice, or the oldest ones first. */
export async function recordReceipt(db: Db, input: {
  customerId: number; amount: number; method: string; date?: string; reference?: string; invoiceId?: number;
}) {
  const open = (await customerInvoices(db))
    .filter(i => i.customerId === input.customerId && i.balance > 0)
    .filter(i => !input.invoiceId || i.id === input.invoiceId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  if (!open.length) throw new BusinessError('This customer has no open invoice to receive against');

  let remaining = round2(Number(input.amount));
  const outstanding = round2(open.reduce((s, i) => s + i.balance, 0));
  if (!(remaining > 0) || remaining > outstanding) {
    throw new BusinessError(`Amount must be between 0 and the outstanding ${outstanding}`);
  }
  for (const invoice of open) {
    if (remaining <= 0) break;
    const amount = Math.min(remaining, invoice.balance);
    await payInvoice(db, { invoiceId: invoice.id, amount, method: input.method, date: input.date, reference: input.reference });
    remaining = round2(remaining - amount);
  }
}

export async function createBill(db: Db, input: {
  vendorName: string; date: string; dueDate: string; category: BillCategory; description: string; subtotal: number;
}) {
  const expense = BILL_CATEGORY_ACCOUNT_MAP[input.category];
  if (!expense) throw new BusinessError('Choose a category');
  if (input.category === 'opening_balance') throw new BusinessError('Enter opening balances on the Opening Balances tab');
  if (input.category === 'parts_purchase') {
    throw new BusinessError('Buy parts through Workshop Ledger > Purchasing, so that stock is received too');
  }
  if (!input.vendorName?.trim() || !input.description?.trim()) throw new BusinessError('Vendor and description are required');
  const date = validDay(input.date, 'Bill date');
  validDay(input.dueDate, 'Due date');
  const subtotal = round2(Number(input.subtotal));
  if (!(subtotal > 0)) throw new BusinessError('Amount must be greater than zero');
  const vat = round2(subtotal * VAT_RATE);
  const total = round2(subtotal + vat);

  const last = await db.vendorBill.aggregate({ _max: { id: true } });
  const billNumber = `BILL-${periodOf(date).slice(0, 4)}-${String((last._max.id ?? 0) + 1).padStart(4, '0')}`;
  await db.vendorBill.create({
    data: {
      billNumber, vendorName: input.vendorName.trim(), date: input.date, dueDate: input.dueDate,
      category: input.category, description: input.description.trim(), subtotal, vat, total,
    },
  });
  await post(db, 'PL', billNumber, `${input.vendorName.trim()}: ${input.description.trim()}`, [
    { account: expense, debit: subtotal },
    { account: ACC.VAT_IN, debit: vat },
    { account: ACC.CREDITORS, credit: total },
  ], date);
}

export async function payBill(db: Db, input: {
  source: string; id: number; amount: number; method: string; date?: string;
}) {
  const date = validDay(input.date ?? today(), 'Payment date');
  const amount = round2(Number(input.amount));
  if (input.source === 'purchase') {
    const invoice = await db.supplierInvoice.findUnique({ where: { id: input.id } });
    if (invoice && amount !== round2(invoice.total)) throw new BusinessError('Supplier invoices are paid in full');
    await paySupplierInvoice(db, input.id, input.method, date);
    return;
  }
  const bill = await db.vendorBill.findUnique({ where: { id: input.id } });
  if (!bill) throw new BusinessError('Bill not found');
  const balance = round2(bill.total - bill.amountPaid);
  if (!(amount > 0) || amount > balance) throw new BusinessError(`Amount must be between 0 and the balance of ${balance}`);
  const nth = await db.posting.count({ where: { module: 'PL', reference: { startsWith: `BP-${bill.billNumber}-` }, account: ACC.CREDITORS } });
  await post(db, 'PL', `BP-${bill.billNumber}-${nth + 1}`, `Payment to ${bill.vendorName}`, [
    { account: ACC.CREDITORS, debit: amount },
    { account: /cash/i.test(input.method) ? ACC.CASH : ACC.BANK, credit: amount },
  ], date);
  await db.vendorBill.update({ where: { id: bill.id }, data: { amountPaid: round2(bill.amountPaid + amount) } });
}

/**
 * Year/month end: move revenue and expense up to the end of the month into the
 * result account, then lock the month.
 */
export async function closeBooks(db: Db, period: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new BusinessError('Choose a month');
  const end = new Date(`${period}-01T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + 1);
  if (end.getTime() > Date.now()) throw new BusinessError(`${period} has not ended yet`);
  const later = await db.accountingPeriod.findFirst({ where: { period: { gte: period } } });
  if (later) throw new BusinessError(`${later.period} is already closed`);

  await processDaybook(db);
  const rows = await db.posting.findMany({ where: { status: 'P', date: { lt: end } } });
  const balance = new Map<string, number>();
  for (const r of rows) {
    const type = account(r.account)?.type;
    if (type !== 'revenue' && type !== 'expense') continue;
    balance.set(r.account, round2((balance.get(r.account) ?? 0) + Number(r.debit) - Number(r.credit)));
  }
  const lines = [...balance].map(([code, value]) => ({ account: code, credit: value }));
  const result = round2([...balance.values()].reduce((s, v) => s + v, 0));
  // a negative credit is turned into a debit by post()
  await post(db, 'CL', `CLOSE-${period}`, `Closing entries for ${period}`,
    [...lines, { account: EQUITY_RESULT, debit: result }], new Date(end.getTime() - 1));
  await processDaybook(db);
  await closePeriod(db, period);
}
