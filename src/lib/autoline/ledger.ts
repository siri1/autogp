/**
 * Nominal ledger, following Autoline's rule: every module posts through one
 * buffer (Posting, status ""), and a daybook run moves lines into the ledger
 * (status "P"). Lines with an unknown account are withheld ("W").
 */
import { CHART_OF_ACCOUNTS } from '@/lib/chart-of-accounts';
import type { Db } from './db';
import { BusinessError, round2 } from './db';

export const ACC = {
  CAPITAL: '101',
  STOCK: '301',
  WIP: '304',
  DEBTORS: '401',
  CREDITORS: '411',
  GIS: '413',
  VAT_OUT: '421',
  VAT_IN: '422',
  CASH: '501',
  BANK: '502',
  COST_OF_PARTS: '601',
  PRICE_VARIANCE: '603',
  WRITE_OFF: '605',
  PARTS_SALES: '701',
  LABOUR_SALES: '711',
} as const;

const KNOWN = new Set(CHART_OF_ACCOUNTS.map(a => a.code));

export const periodOf = (date: Date) => date.toISOString().slice(0, 7);

export async function assertPeriodOpen(db: Db, date = new Date()) {
  const period = periodOf(date);
  if (await db.accountingPeriod.findUnique({ where: { period } })) {
    throw new BusinessError(`Accounting period ${period} is closed`);
  }
}

export interface Line { account: string; debit?: number; credit?: number }

/** Write one balanced journal to the posting buffer. */
export async function post(
  db: Db,
  module: string,
  reference: string,
  description: string,
  lines: Line[],
  date = new Date()
) {
  const rows = lines
    .map(l => {
      let debit = round2(l.debit ?? 0);
      let credit = round2(l.credit ?? 0);
      // a negative amount belongs on the other side
      if (debit < 0) { credit = round2(credit - debit); debit = 0; }
      if (credit < 0) { debit = round2(debit - credit); credit = 0; }
      return { account: l.account, debit, credit };
    })
    .filter(l => l.debit !== 0 || l.credit !== 0);
  if (!rows.length) return;

  const difference = round2(rows.reduce((s, l) => s + l.debit - l.credit, 0));
  if (difference !== 0) {
    throw new BusinessError(`Unbalanced posting ${reference}: difference ${difference}`);
  }
  await assertPeriodOpen(db, date);
  await db.posting.createMany({
    data: rows.map(l => ({ ...l, module, reference, description, date })),
  });
}

/**
 * Post invoices and payments raised anywhere in the app that have no journal
 * yet, and reverse journals of cancelled invoices. Keeps every screen's
 * documents in the ledger without each one having to post for itself.
 */
export async function collectSubledgers(db: Db) {
  const posted = new Set(
    (await db.posting.findMany({ where: { module: 'SL' }, select: { reference: true }, distinct: ['reference'] }))
      .map(p => p.reference)
  );
  const closed = new Set((await db.accountingPeriod.findMany()).map(p => p.period));
  // Documents dated in a closed period are posted into the current one. If that
  // is closed too they wait, so that reading the ledger never fails.
  const dateFor = (d: Date) => {
    if (!closed.has(periodOf(d))) return d;
    return closed.has(periodOf(new Date())) ? null : new Date();
  };

  const invoices = await db.invoice.findMany({
    where: { deletedAt: null },
    include: { job: { include: { wipLines: true } } },
  });
  for (const inv of invoices) {
    const total = Number(inv.total);
    const vat = Number(inv.taxAmount);
    if (inv.status === 'CANCELLED') {
      if (posted.has(inv.invoiceNumber) && !posted.has(`${inv.invoiceNumber}-REV`) && !closed.has(periodOf(new Date()))) {
        const original = await db.posting.findMany({ where: { reference: inv.invoiceNumber } });
        await post(db, 'SL', `${inv.invoiceNumber}-REV`, `Cancelled ${inv.invoiceNumber}`,
          original.map(p => ({ account: p.account, debit: Number(p.credit), credit: Number(p.debit) })));
      }
      continue;
    }
    const date = dateFor(inv.issuedAt);
    if (posted.has(inv.invoiceNumber) || total <= 0 || !date) continue;

    const billed = inv.job.wipLines.filter(l => l.invStatus === 'X');
    const net = round2(total - vat);
    const parts = round2(billed.filter(l => l.type === 'part').reduce((s, l) => s + l.quantity * l.unitPrice, 0));
    const cost = round2(billed.filter(l => l.type === 'part').reduce((s, l) => s + l.quantity * l.unitCost, 0));
    await post(db, 'SL', inv.invoiceNumber, `Customer invoice ${inv.invoiceNumber}`, [
      { account: ACC.DEBTORS, debit: total },
      { account: ACC.PARTS_SALES, credit: parts },
      { account: ACC.LABOUR_SALES, credit: round2(net - parts) },
      { account: ACC.VAT_OUT, credit: vat },
      { account: ACC.COST_OF_PARTS, debit: cost },
      { account: ACC.WIP, credit: cost },
    ], date);
  }

  const payments = await db.payment.findMany({ where: { deletedAt: null } });
  for (const pay of payments) {
    const date = dateFor(pay.paymentDate);
    if (posted.has(pay.paymentNumber) || !date) continue;
    const account = /cash|dinheiro/i.test(pay.method) ? ACC.CASH : ACC.BANK;
    await post(db, 'SL', pay.paymentNumber, `Customer payment ${pay.paymentNumber}`, [
      { account, debit: Number(pay.amount) },
      { account: ACC.DEBTORS, credit: Number(pay.amount) },
    ], date);
  }
}

export async function processDaybook(db: Db) {
  await collectSubledgers(db);
  const waiting = await db.posting.findMany({ where: { status: { in: ['', 'W'] } } });
  if (!waiting.length) return { daybook: null, processed: 0, withheld: 0 };

  const last = await db.posting.aggregate({ _max: { daybook: true } });
  const daybook = (last._max.daybook ?? 0) + 1;
  const good = waiting.filter(p => KNOWN.has(p.account)).map(p => p.id);
  const bad = waiting.filter(p => !KNOWN.has(p.account)).map(p => p.id);
  await db.posting.updateMany({ where: { id: { in: good } }, data: { status: 'P', daybook } });
  await db.posting.updateMany({ where: { id: { in: bad } }, data: { status: 'W' } });
  return { daybook, processed: good.length, withheld: bad.length };
}

/** Trial balance plus the control-account checks from the Autoline "Controls" sheet. */
export async function ledgerView(db: Db) {
  await collectSubledgers(db);
  const postings = await db.posting.findMany({ orderBy: { id: 'desc' } });

  const balance = new Map<string, number>();
  for (const p of postings) {
    balance.set(p.account, round2((balance.get(p.account) ?? 0) + Number(p.debit) - Number(p.credit)));
  }
  const name = (code: string) => CHART_OF_ACCOUNTS.find(a => a.code === code)?.name ?? 'Unknown account';
  const trialBalance = [...balance.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([account, value]) => ({ account, name: name(account), debit: value > 0 ? value : 0, credit: value < 0 ? -value : 0 }));

  const bills = await db.vendorBill.findMany();
  const [parts, issued, received, supplierInvoices, invoices, payments, periods] = await Promise.all([
    db.part.findMany({ where: { deletedAt: null } }),
    db.wipLine.findMany({ where: { type: 'part', progress: 'X', invStatus: { not: 'X' } } }),
    db.purchaseOrder.findMany({ where: { status: 'R' }, include: { lines: true } }),
    db.supplierInvoice.findMany({ where: { status: '' } }),
    db.invoice.findMany({ where: { deletedAt: null, status: { not: 'CANCELLED' } } }),
    db.payment.findMany({ where: { deletedAt: null } }),
    db.accountingPeriod.findMany({ orderBy: { period: 'desc' } }),
  ]);
  const sum = <T>(rows: T[], f: (row: T) => number) => round2(rows.reduce((s, r) => s + f(r), 0));
  const control = (account: string, expected: number, sign = 1) => {
    const actual = round2(sign * (balance.get(account) ?? 0));
    return { account, name: name(account), ledger: actual, expected, variance: round2(actual - expected) };
  };

  return {
    trialBalance,
    controls: [
      control(ACC.STOCK, sum(parts, p => p.currentStock * p.costPrice)),
      control(ACC.WIP, sum(issued, l => l.quantity * l.unitCost)),
      control(ACC.GIS, sum(received, o => sum(o.lines, l => l.quantity * l.costPrice)), -1),
      control(ACC.CREDITORS, round2(sum(supplierInvoices, i => i.total) + sum(bills, b => b.total - b.amountPaid)), -1),
      control(ACC.DEBTORS, round2(sum(invoices.filter(i => Number(i.total) > 0), i => Number(i.total)) - sum(payments, p => Number(p.amount)))),
    ],
    waiting: postings.filter(p => p.status !== 'P').length,
    postings: postings.slice(0, 200).map(p => ({ ...p, debit: Number(p.debit), credit: Number(p.credit) })),
    closedPeriods: periods.map(p => p.period),
  };
}

export async function closePeriod(db: Db, period: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new BusinessError('Period must be YYYY-MM');
  await collectSubledgers(db);
  const start = new Date(`${period}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const open = await db.posting.count({ where: { status: { not: 'P' }, date: { gte: start, lt: end } } });
  if (open) throw new BusinessError(`Process the daybook first: ${open} posting line(s) in ${period} are not processed`);
  await db.accountingPeriod.create({ data: { period } });
}
