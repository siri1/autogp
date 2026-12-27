import { NextRequest, NextResponse } from 'next/server';
import { BusinessError, inTransaction, type Db } from '@/lib/autoline/db';
import { closePeriod, ledgerView, processDaybook } from '@/lib/autoline/ledger';
import * as workshop from '@/lib/autoline/workshop';
import * as purchasing from '@/lib/autoline/purchasing';
import * as stockcheck from '@/lib/autoline/stockcheck';
import * as accounting from '@/lib/autoline/accounting';
import * as opening from '@/lib/autoline/opening';

const views: Record<string, (db: Db) => Promise<unknown>> = {
  wip: async db => ({
    jobs: await db.job.findMany({
      where: { deletedAt: null },
      include: { wipLines: { orderBy: { id: 'asc' } }, invoice: { include: { payments: true } } },
      orderBy: { id: 'desc' },
      take: 200,
    }),
    customers: await db.customer.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    parts: await db.part.findMany({ where: { deletedAt: null }, orderBy: { partNumber: 'asc' } }),
  }),
  purchasing: async db => ({
    suggestions: await purchasing.suggestedOrder(db),
    orders: await db.purchaseOrder.findMany({
      include: { supplier: true, invoice: true, lines: { include: { part: true } } },
      orderBy: { id: 'desc' },
      take: 100,
    }),
  }),
  stock: async db => ({
    check: await db.stockCheck.findFirst({
      where: { status: 'open' },
      include: { lines: { include: { part: true }, orderBy: { id: 'asc' } } },
    }),
    movements: await db.stockMovement.findMany({ orderBy: { id: 'desc' }, take: 100 }),
  }),
  ledger: ledgerView,
  accounting: accounting.accountingView,
};

const actions: Record<string, (db: Db, body: any) => Promise<unknown>> = {
  createJob: (db, b) => workshop.createJob(db, b),
  addLine: (db, b) => workshop.addLine(db, b),
  issueLine: (db, b) => workshop.issueLine(db, b.lineId),
  completeLine: (db, b) => workshop.completeLine(db, b.lineId),
  holdLine: (db, b) => workshop.holdLine(db, b.lineId, b.held),
  removeLine: (db, b) => workshop.removeLine(db, b.lineId),
  invoiceJob: (db, b) => workshop.invoiceJob(db, b.jobId),
  payInvoice: (db, b) => workshop.payInvoice(db, b),
  createOrder: (db, b) => purchasing.createOrder(db, b),
  receiveOrder: (db, b) => purchasing.receiveOrder(db, b.orderId),
  verifyInvoice: (db, b) => purchasing.verifyInvoice(db, b),
  paySupplierInvoice: (db, b) => purchasing.paySupplierInvoice(db, b.invoiceId, b.method),
  generateCheck: db => stockcheck.generateCheck(db),
  enterCount: (db, b) => stockcheck.enterCount(db, b.lineId, b.counted),
  updateStock: (db, b) => stockcheck.updateStock(db, b.checkId),
  processDaybook: db => processDaybook(db),
  closePeriod: (db, b) => closePeriod(db, b.period),
  addJournal: (db, b) => accounting.addJournal(db, b),
  recordReceipt: (db, b) => accounting.recordReceipt(db, b),
  createBill: (db, b) => accounting.createBill(db, b),
  payBill: (db, b) => accounting.payBill(db, b),
  closeBooks: (db, b) => accounting.closeBooks(db, b.period),
  addCustomerBalance: (db, b) => opening.addCustomerBalance(db, b),
  removeCustomerBalance: (db, b) => opening.removeCustomerBalance(db, b),
  addSupplierBalance: (db, b) => opening.addSupplierBalance(db, b),
  removeSupplierBalance: (db, b) => opening.removeSupplierBalance(db, b),
  setAccountBalance: (db, b) => opening.setAccountBalance(db, b),
};

function failure(error: unknown) {
  if (error instanceof BusinessError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if ((error as { code?: string })?.code === 'P2002') {
    return NextResponse.json({ error: 'That record already exists' }, { status: 409 });
  }
  console.error('Autoline API error:', error);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const view = views[request.nextUrl.searchParams.get('view') ?? ''];
  if (!view) return NextResponse.json({ error: 'Unknown view' }, { status: 400 });
  try {
    return NextResponse.json(await inTransaction(view));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const action = body && actions[body.action];
  if (!action) return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  try {
    const result = await inTransaction(db => action(db, body));
    return NextResponse.json({ ok: true, result: result ?? null });
  } catch (error) {
    return failure(error);
  }
}
