/**
 * End-to-end test of every module, against a throwaway database.
 *
 *   npm run build && npm run test:e2e
 *
 * Needs TEST_DATABASE_URL (or DATABASE_URL in .env, whose database name gets
 * "_test" added). The test database must exist and have the current schema.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import pg from 'pg';

function testDatabaseUrl() {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const line = readFileSync('.env', 'utf8').split(/\r?\n/).filter(l => /^\s*DATABASE_URL\s*=/.test(l)).pop();
    const parsed = new URL(line.replace(/^[^=]*=/, '').trim().replace(/^["']|["']$/g, ''));
    parsed.pathname = `${parsed.pathname.replace(/_db$/, '')}_test`;
    url = parsed.toString();
  }
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('Refusing to run: database name must end in _test');
  return url;
}

const DATABASE_URL = testDatabaseUrl();
const PORT = Number(process.env.PORT || 3100);
const BASE = `http://127.0.0.1:${PORT}`;
const db = new pg.Client({ connectionString: DATABASE_URL });
const sql = async (text, values) => (await db.query(text, values)).rows;

const results = [];
let current = '';
const module_ = name => { current = name; };
async function test(name, fn) {
  try {
    await fn();
    results.push({ module: current, name, ok: true });
  } catch (error) {
    results.push({ module: current, name, ok: false, message: error.message });
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function call(method, path, body) {
  const response = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: response.status, body: json, text, type: response.headers.get('content-type') ?? '' };
}
const get = path => call('GET', path);
const post = (path, body) => call('POST', path, body);
async function expectStatus(promise, status = 200) {
  const r = await promise;
  assert(r.status === status, `expected ${status}, got ${r.status}: ${r.text.slice(0, 250)}`);
  return r.body;
}
const autoline = (action, body = {}) => post('/api/autoline', { action, ...body });
const act = async (action, body) => (await expectStatus(autoline(action, body))).result;
const view = name => expectStatus(get(`/api/autoline?view=${name}`));

async function resetDatabase() {
  const tables = await sql(`select tablename from pg_tables where schemaname='public' and tablename <> '_prisma_migrations'`);
  await db.query(`truncate ${tables.map(t => `"${t.tablename}"`).join(', ')} restart identity cascade`);
}

async function run() {
  const run = Date.now().toString().slice(-6);
  const today = new Date().toISOString().slice(0, 10);
  const state = {};

  module_('Customers (CRM)');
  const crm = [
    { id: 1, firstName: 'Teste', lastName: 'Um', email: `um${run}@example.com`, phone: '900000001', customerSince: today, tags: [], notes: [] },
    { id: 2, firstName: 'Teste', lastName: 'Dois', email: `dois${run}@example.com`, phone: '900000002', customerSince: today, tags: [], notes: [] },
  ];
  await test('save and reload', async () => {
    await expectStatus(post('/api/crm-customers', crm));
    const rows = await expectStatus(get('/api/crm-customers'));
    assert(rows.length === 2, `expected 2, got ${rows.length}`);
  });
  await test('ids are stable across saves and mirrored to accounts', async () => {
    await expectStatus(post('/api/crm-customers', crm));
    const rows = await expectStatus(get('/api/crm-customers'));
    assert(rows.map(r => r.id).join() === '1,2', `ids changed: ${rows.map(r => r.id)}`);
    const accounts = await sql('select id, name from "Customer" order by id');
    assert(accounts.length === 2 && accounts[0].name === 'Teste Um', JSON.stringify(accounts));
  });
  await test('customer account endpoint', async () => { await expectStatus(get('/api/customers/1/account')); });
  await test('customer list', async () => { await expectStatus(get('/api/customers')); });

  module_('Vehicles');
  const vehicle = plate => ({ plate, make: 'Toyota', model: 'Hilux', year: 2022, ownerId: 1, ownerName: 'Teste Um' });
  await test('save keeps ids and never drops other vehicles', async () => {
    await expectStatus(post('/api/vehicles', [vehicle('LD-11-11-AA'), vehicle('LD-22-22-BB')]));
    const first = await expectStatus(get('/api/vehicles'));
    await expectStatus(post('/api/vehicles', [vehicle('LD-11-11-AA')]));
    const second = await expectStatus(get('/api/vehicles'));
    assert(second.length === 2 && second[0].id === first[0].id, JSON.stringify(second.map(v => [v.id, v.plate])));
  });
  await test('check-in lookup', async () => {
    const body = await expectStatus(get('/api/vehicle-checkin?plate=LD-11-11-AA'));
    assert(body.found, 'vehicle not found');
  });

  module_('Users and mechanics');
  await test('create technician and advisor', async () => {
    for (const [name, role] of [['Tec Teste', 'TECHNICIAN'], ['Cons Teste', 'SERVICE_ADVISOR']]) {
      const r = await post('/api/users', { name, email: `${role}${run}@example.com`, password: 'x-test-only-1', role });
      assert(r.status < 300, `${r.status} ${r.text.slice(0, 200)}`);
    }
    const technicians = await expectStatus(get('/api/users/technicians'));
    assert(technicians.length === 1, 'technician not listed');
    state.mechanicId = technicians[0].id;
    await expectStatus(get('/api/users/advisors'));
    await expectStatus(get('/api/mechanics?active=true'));
  });

  module_('Appointments');
  const booking = (plate, date, extra = {}) => ({
    date, time: '09:00', duration: 60, customerId: 1, customerName: 'Teste Um', customerPhone: '900000001',
    vehicleMake: 'Toyota', vehicleModel: 'Hilux', vehiclePlate: plate, description: 'Service',
    serviceType: 'GENERAL_SERVICE', status: 'MARCACAO', createdDate: today, ...extra,
  });
  await test('server numbers new bookings; reload keeps both', async () => {
    const a = await expectStatus(post('/api/appointments', [booking('LD-11-11-AA', '2027-01-10', { assignedTechnicianId: state.mechanicId })]));
    const b = await expectStatus(post('/api/appointments', [booking('LD-22-22-BB', '2027-01-11')]));
    assert(a.createdNumbers[0] !== b.createdNumbers[0], 'duplicate numbers');
    const list = await expectStatus(get('/api/appointments?pageSize=100'));
    assert(list.data.length === 2 && list.data[0].customerName === 'Teste Um', JSON.stringify(list).slice(0, 200));
    state.appointments = list.data;
  });
  await test('re-saving the list updates, never duplicates', async () => {
    await expectStatus(post('/api/appointments', state.appointments));
    const [{ n }] = await sql('select count(*)::int n from "Appointment"');
    assert(n === 2, `now ${n}`);
  });
  await test('double booking refused', async () => {
    await expectStatus(post('/api/appointments', [booking('LD-11-11-AA', '2027-01-10')]), 409);
  });
  await test('availability', async () => { await expectStatus(get('/api/appointments/availability?date=2027-01-10')); });
  await test('reception moves booking to quotation queue', async () => {
    const id = state.appointments[0].id;
    await expectStatus(call('PATCH', `/api/appointments/${id}/reception`, { damageMarkers: [], fuelLevelOnArrival: '1/2', kilometragemEntrada: 1000 }));
    const [row] = await sql('select status, "mileageOnArrival" from "Appointment" where id=$1', [id]);
    assert(row.status === 'ORCAMENTACAO' && row.mileageOnArrival === 1000, JSON.stringify(row));
  });
  await test('walk-in', async () => {
    const r = await post('/api/appointments/walk-in', {
      customerName: 'Walk In', customerPhone: '911', vehicleMake: 'Kia', vehicleModel: 'Rio', vehiclePlate: 'LD-99-99-ZZ',
      damageMarkers: [], fuelLevelOnArrival: '1/4', kilometragemEntrada: 5,
    });
    assert(r.status === 201, `${r.status} ${r.text.slice(0, 250)}`);
  });
  await test('cancel cascades', async () => {
    const id = state.appointments[1].id;
    await expectStatus(post(`/api/appointments/${id}/cancel`, { reason: 'test' }));
    const [row] = await sql('select status from "Appointment" where id=$1', [id]);
    assert(row.status === 'CANCELADO', row.status);
  });

  module_('Quotations');
  const quotation = {
    quotationNumber: `QT-${run}`, date: today, validUntil: today, customerId: 1, customerName: 'Teste Um',
    vehicleMake: 'Toyota', vehicleModel: 'Hilux', vehiclePlate: 'LD-11-11-AA', items: [], subtotal: 100, vatRate: 0.14,
    vatAmount: 14, total: 114, status: 'draft', createdBy: 'test',
  };
  await test('save and reload with names', async () => {
    await expectStatus(post('/api/quotations', [{ ...quotation, appointmentId: state.appointments[0].id }]));
    const rows = await expectStatus(get('/api/quotations'));
    assert(rows.length === 1 && rows[0].vehiclePlate === 'LD-11-11-AA', JSON.stringify(rows));
    state.quotationId = rows[0].id;
  });
  await test('approve advances the appointment', async () => {
    await expectStatus(post(`/api/quotations/${state.quotationId}/approve`, {}));
    const [row] = await sql('select status from "Appointment" where id=$1', [state.appointments[0].id]);
    assert(row.status === 'ORCAMENTO_ACEITE', row.status);
  });

  module_('Job cards and clocking');
  await test('create job from appointment', async () => {
    const id = state.appointments[0].id;
    await expectStatus(post(`/api/appointments/${id}/auto-job`));
    const [row] = await sql('select status, "jobCardId" from "Appointment" where id=$1', [id]);
    assert(row.status === 'ORDEM_SERVICO' && row.jobCardId, JSON.stringify(row));
    state.jobId = row.jobCardId;
  });
  await test('job list reload and save round trip', async () => {
    const list = await expectStatus(get('/api/jobs?pageSize=100'));
    assert(list.data.length >= 1, 'no jobs returned');
    const rows = list.data.map(j => ({ ...j, subtotal: Number(j.subtotal), vatAmount: Number(j.vatAmount), total: Number(j.total) }));
    await expectStatus(post('/api/jobs', rows));
  });
  await test('job detail, active-by-plate, closure check', async () => {
    await expectStatus(get(`/api/jobs/${state.jobId}`));
    await expectStatus(get('/api/jobs/active-by-plate?plate=LD-11-11-AA'));
    await expectStatus(post(`/api/jobs/${state.jobId}/closure-check`, {}));
  });
  await test('clock in, board, clock out', async () => {
    const [v] = await sql('select id from "Vehicle" where plate=$1', ['LD-11-11-AA']);
    await expectStatus(post('/api/clocking/clock-in', { mechanicId: state.mechanicId, jobId: state.jobId, vehicleId: v.id }), 201);
    await expectStatus(get('/api/clocking/board'));
    await expectStatus(post('/api/clocking/clock-out', { mechanicId: state.mechanicId }));
  });
  await test('finish work, invoice, pay from the appointment', async () => {
    const id = state.appointments[0].id;
    await sql('update "Job" set total=228, subtotal=200 where id=$1', [state.jobId]);
    for (const [target, body] of [['TRABALHO_CONCLUIDO'], ['FATURADO'], ['PAGO', { amount: 228, method: 'cash' }]]) {
      const r = await call('PATCH', `/api/appointments/${id}/status?targetStatus=${target}`, body ?? {});
      assert(r.status === 200 && r.body.success, `${target}: ${r.status} ${r.text.slice(0, 250)}`);
    }
  });

  module_('Inspection');
  await test('save and reload', async () => {
    const item = {
      inspectionNumber: `INS-${run}`, date: today, time: '10:00', customerId: 1, customerName: 'Teste Um', vehiclePlate: 'LD-11-11-AA',
      vehicleMake: 'Toyota', vehicleModel: 'Hilux', mileage: 10, fuelLevel: '1/2', damageMarkers: [], generalNotes: '',
      technicianName: 'Tec', status: 'draft', createdDate: today,
    };
    await expectStatus(post('/api/inspections', [item]));
    await expectStatus(post('/api/inspections', [{ ...item, status: 'completed' }]));
    const rows = await expectStatus(get('/api/inspections'));
    assert(rows.length === 1 && rows[0].status === 'completed', JSON.stringify(rows).slice(0, 200));
  });

  module_('Vehicles in service');
  await test('save and reload', async () => {
    const item = {
      id: 424242, jobNumber: `VIS-${run}`, plate: 'LD-22-22-BB', make: 'Toyota', model: 'Hilux', year: 2022, ownerName: 'Teste Um',
      ownerPhone: '900', technicianName: 'Tec', serviceType: 'REPAIR', stage: 'on-bay', entryDate: today, entryTime: '10:00',
      estimatedCompletion: today,
    };
    await expectStatus(post('/api/vehicles-in-service', [item]));
    await expectStatus(post('/api/vehicles-in-service', [{ ...item, stage: 'completed' }]));
    const rows = await expectStatus(get('/api/vehicles-in-service'));
    assert(rows.length === 1 && rows[0].stage === 'completed', JSON.stringify(rows).slice(0, 200));
  });
  await test('completed jobs', async () => { await expectStatus(get('/api/completed-jobs')); });

  module_('Parts and suppliers');
  const part = {
    partNumber: `OF-${run}`, name: 'Oil filter', description: '', category: 'Filters', manufacturer: 'Toyota', supplierName: 'Test Supplier',
    currentStock: 5, minimumStock: 1, maximumStock: 20, reorderPoint: 4, unit: 'un', costPrice: 1000, sellPrice: 1500,
    location: 'A1', lastRestocked: today, lastSold: today,
  };
  await test('save, resave and reload', async () => {
    await expectStatus(post('/api/parts', [part]));
    await expectStatus(post('/api/parts', [part]));
    const rows = await expectStatus(get('/api/parts'));
    assert(rows.length === 1 && rows[0].supplierName === 'Test Supplier', JSON.stringify(rows));
    state.part = rows[0];
    const suppliers = await expectStatus(get('/api/suppliers'));
    assert(suppliers.length === 1, `suppliers ${suppliers.length}`);
  });
  await test('stock movements and parts quotes', async () => {
    await expectStatus(get('/api/stock-movements'));
    const q = { quoteNumber: `PQ-${run}`, date: today, validUntil: today, customerName: 'X', items: [], status: 'open' };
    await expectStatus(post('/api/parts-quotes', [q]));
    await expectStatus(post('/api/parts-quotes', [q]));
    const rows = await expectStatus(get('/api/parts-quotes'));
    assert(rows.length === 1, `quotes ${rows.length}`);
  });

  module_('Maintenance packs');
  await test('save, delete and reload', async () => {
    const pack = n => ({ packNumber: n, name: n, description: '', category: 'x', labourTasks: [], totalHours: 1, totalAmount: 1, isActive: true, createdDate: today, applicableMakes: [] });
    await expectStatus(post('/api/maintenance-packs', [pack('MP-1'), pack('MP-2')]));
    await expectStatus(post('/api/maintenance-packs', [pack('MP-1')]));
    const rows = await expectStatus(get('/api/maintenance-packs'));
    assert(rows.length === 1, `packs ${rows.length}`);
  });

  module_('Workshop Ledger: jobs');
  await test('open job, add lines, backorder is detected', async () => {
    const job = await act('createJob', { customerId: 1, vehiclePlate: 'ld-22-22-bb' });
    state.wip = job.id;
    state.inStock = (await act('addLine', { jobId: job.id, type: 'part', partId: state.part.id, quantity: 2 })).id;
    const short = await act('addLine', { jobId: job.id, type: 'part', partId: state.part.id, quantity: 8 });
    assert(short.progress === 'S', `expected backorder, got ${short.progress}`);
    state.short = short.id;
    state.labour = (await act('addLine', { jobId: job.id, type: 'labour', description: 'Fit filter', quantity: 1.5, unitPrice: 2000 })).id;
  });
  await test('cannot invoice unfinished lines', async () => {
    await expectStatus(autoline('invoiceJob', { jobId: state.wip }), 409);
  });
  await test('issue reduces stock; cannot issue more than on hand', async () => {
    await act('issueLine', { lineId: state.inStock });
    const [row] = await sql('select "currentStock" from "Part" where id=$1', [state.part.id]);
    assert(row.currentStock === 3, `stock ${row.currentStock}`);
    await expectStatus(autoline('issueLine', { lineId: state.short }), 409);
  });

  module_('Workshop Ledger: purchasing');
  await test('suggested order covers the backorder', async () => {
    const data = await view('purchasing');
    const s = data.suggestions.find(x => x.partId === state.part.id);
    assert(s && s.quantity === 25 && s.backorder === 8, JSON.stringify(data.suggestions));
    state.suggestion = s;
  });
  await test('order, receive: stock up, average cost, job line reserved', async () => {
    const order = await act('createOrder', { supplierId: state.suggestion.supplierId, lines: [{ partId: state.part.id, quantity: 25, costPrice: 1200 }] });
    state.order = order.id;
    await act('receiveOrder', { orderId: order.id });
    const [p] = await sql('select "currentStock", "costPrice" from "Part" where id=$1', [state.part.id]);
    assert(p.currentStock === 28, `stock ${p.currentStock}`);
    assert(Math.abs(p.costPrice - (3 * 1000 + 25 * 1200) / 28) < 0.01, `average ${p.costPrice}`);
    const [line] = await sql('select progress from "WipLine" where id=$1', [state.short]);
    assert(line.progress === 'R', `line ${line.progress}`);
    await expectStatus(autoline('receiveOrder', { orderId: order.id }), 409);
  });
  await test('verify supplier invoice with price variance, then pay', async () => {
    await act('verifyInvoice', { orderId: state.order, reference: `SUP-${run}`, net: 30500 });
    const [inv] = await sql('select id, variance, total from "SupplierInvoice"');
    assert(inv.variance === 500 && inv.total === 34770, JSON.stringify(inv));
    await act('paySupplierInvoice', { invoiceId: inv.id });
    await expectStatus(autoline('paySupplierInvoice', { invoiceId: inv.id }), 409);
  });

  module_('Workshop Ledger: invoicing');
  await test('issue reserved part, complete labour, invoice', async () => {
    await act('issueLine', { lineId: state.short });
    await act('completeLine', { lineId: state.labour });
    state.invoice = await act('invoiceJob', { jobId: state.wip });
    // 10 parts x 1500 + 1.5 h x 2000 = 18000 net, 14% IVA
    assert(Number(state.invoice.total) === 20520, `total ${state.invoice.total}`);
    await expectStatus(autoline('addLine', { jobId: state.wip, type: 'labour', description: 'late', quantity: 1, unitPrice: 1 }), 409);
  });
  await test('invoice list and PDF', async () => {
    await expectStatus(get('/api/invoices'));
    await expectStatus(get('/api/invoices/pending'));
    await expectStatus(get('/api/jobs/ready-for-invoicing'));
    await expectStatus(get(`/api/invoices/${state.invoice.id}`));
    await expectStatus(get(`/api/invoices/${state.invoice.id}/payments`));
    const pdf = await get(`/api/invoices/${state.invoice.id}/pdf?download=true`);
    assert(pdf.status === 200, `pdf ${pdf.status} ${pdf.text.slice(0, 200)}`);
  });
  await test('part payment, overpayment refused, settle', async () => {
    await act('payInvoice', { invoiceId: state.invoice.id, amount: 520, method: 'cash' });
    await expectStatus(autoline('payInvoice', { invoiceId: state.invoice.id, amount: 999999, method: 'cash' }), 409);
    await act('payInvoice', { invoiceId: state.invoice.id, amount: 20000, method: 'bank' });
    const [row] = await sql('select status from "Invoice" where id=$1', [state.invoice.id]);
    assert(row.status === 'PAID', row.status);
  });

  module_('Workshop Ledger: stock check');
  await test('freeze, count, update', async () => {
    await act('generateCheck');
    await expectStatus(autoline('generateCheck'), 409);
    const data = await view('stock');
    const line = data.check.lines[0];
    await act('enterCount', { lineId: line.id, counted: line.frozen - 1 });
    await act('updateStock', { checkId: data.check.id });
    const [p] = await sql('select "currentStock" from "Part" where id=$1', [state.part.id]);
    assert(p.currentStock === line.frozen - 1, `stock ${p.currentStock}`);
  });

  module_('Workshop Ledger: nominal ledger');
  await test('daybook processes every waiting line', async () => {
    const result = await act('processDaybook');
    assert(result.processed > 0 && result.withheld === 0, JSON.stringify(result));
    const data = await view('ledger');
    assert(data.waiting === 0, `waiting ${data.waiting}`);
  });
  await test('trial balance balances', async () => {
    const { trialBalance } = await view('ledger');
    const diff = trialBalance.reduce((s, r) => s + r.debit - r.credit, 0);
    assert(Math.abs(diff) < 0.01, `out by ${diff}`);
  });
  await test('control accounts agree with the subledgers', async () => {
    const { controls } = await view('ledger');
    const off = controls.filter(c => Math.abs(c.variance) >= 0.05);
    assert(!off.length, off.map(c => `${c.account} ${c.name}: ledger ${c.ledger}, expected ${c.expected}`).join('; '));
  });
  await test('closed period refuses postings', async () => {
    await act('closePeriod', { period: today.slice(0, 7) });
    const job = await act('createJob', { customerId: 2, vehiclePlate: 'LD-33-33-CC' });
    const line = await act('addLine', { jobId: job.id, type: 'part', partId: state.part.id, quantity: 1 });
    await expectStatus(autoline('issueLine', { lineId: line.id }), 409);
    const [p] = await sql('select "currentStock" from "Part" where id=$1', [state.part.id]);
    const [m] = await sql(`select count(*)::int n from "StockMovement" where reference=$1`, [job.jobNumber]);
    assert(m.n === 0, `stock moved although posting failed (stock ${p.currentStock})`);
  });

  module_('Accounting screen');
  const accounting = () => view('accounting');
  const netOf = (data, code) => data.transactions.flatMap(x => x.entries)
    .filter(e => e.accountCode === code).reduce((s, e) => s + e.debit - e.credit, 0);
  // the test above closed this month; reopen it in the test database
  const reopen = () => db.query('delete from "AccountingPeriod"');
  await test('shows the same figures as the workshop ledger', async () => {
    await reopen();
    await act('processDaybook');
    const data = await accounting();
    const { trialBalance } = await view('ledger');
    for (const row of trialBalance) {
      assert(Math.abs(netOf(data, row.account) - (row.debit - row.credit)) < 0.01, `account ${row.account} differs`);
    }
    assert(data.invoices.some(i => i.id === state.invoice.id && i.status === 'paid'), 'invoice missing from register');
    assert(data.bills.some(b => b.source === 'purchase' && b.status === 'paid'), 'supplier invoice missing from bills');
  });
  await test('manual journal posts; bad journals refused', async () => {
    const journal = (reference, entries, date = today) => autoline('addJournal', { date, reference, description: 'Test', entries });
    const capital = [{ accountCode: '502', debit: 1000, credit: 0 }, { accountCode: '101', debit: 0, credit: 1000 }];
    await expectStatus(journal(`JE-${run}`, capital));
    await expectStatus(journal(`JE-${run}`, capital), 409);
    await expectStatus(journal('JE-X1', [{ accountCode: '502', debit: 5, credit: 0 }, { accountCode: '101', debit: 0, credit: 4 }]), 409);
    await expectStatus(journal('JE-X2', [{ accountCode: '301', debit: 5, credit: 0 }, { accountCode: '101', debit: 0, credit: 5 }]), 409);
  });
  await test('expense bill: create, part pay, settle, controls still agree', async () => {
    await act('createBill', { vendorName: 'ENDE', date: today, dueDate: today, category: 'electricity_water', description: 'Power', subtotal: 1000 });
    let bill = (await accounting()).bills.find(b => b.source === 'expense');
    assert(bill.total === 1140 && bill.status === 'pending', JSON.stringify(bill));
    await act('payBill', { source: 'expense', id: bill.id, amount: 140, method: 'cash', date: today });
    await expectStatus(autoline('payBill', { source: 'expense', id: bill.id, amount: 5000, method: 'cash', date: today }), 409);
    let off = (await view('ledger')).controls.filter(c => Math.abs(c.variance) >= 0.05);
    assert(!off.length, JSON.stringify(off));
    await act('payBill', { source: 'expense', id: bill.id, amount: 1000, method: 'bank_transfer', date: today });
    bill = (await accounting()).bills.find(b => b.source === 'expense');
    assert(bill.status === 'paid', bill.status);
  });
  await test('receipt goes to the oldest invoice first', async () => {
    const newInvoice = async hours => {
      const job = await act('createJob', { customerId: 2, vehiclePlate: 'LD-44-44-DD' });
      const line = await act('addLine', { jobId: job.id, type: 'labour', description: 'x', quantity: hours, unitPrice: 1000 });
      await act('completeLine', { lineId: line.id });
      return act('invoiceJob', { jobId: job.id });
    };
    const first = await newInvoice(1);
    const second = await newInvoice(1);
    await expectStatus(autoline('recordReceipt', { customerId: 2, amount: 999999, method: 'cash', date: today }), 409);
    await act('recordReceipt', { customerId: 2, amount: 1500, method: 'bank_transfer', date: today, reference: 'TRF-1' });
    const { invoices } = await accounting();
    const [a, b] = [first, second].map(i => invoices.find(x => x.id === i.id));
    assert(a.status === 'paid' && b.amountPaid === 360 && b.balance === 780, JSON.stringify([a, b]));
  });
  await test('close an ended month: profit moves to equity and the month locks', async () => {
    const lastMonth = new Date();
    lastMonth.setUTCDate(0);
    const date = lastMonth.toISOString().slice(0, 10);
    await act('addJournal', { date, reference: 'JE-OLD', description: 'Old rent', entries: [{ accountCode: '622', debit: 300, credit: 0 }, { accountCode: '502', debit: 0, credit: 300 }] });
    await expectStatus(autoline('closeBooks', { period: today.slice(0, 7) }), 409);
    await act('closeBooks', { period: date.slice(0, 7) });
    const data = await accounting();
    const upToClose = data.transactions.filter(x => x.date <= date);
    assert(Math.abs(netOf({ transactions: upToClose }, '622')) < 0.01, 'expense not closed');
    assert(Math.abs(netOf({ transactions: upToClose }, '13') - 300) < 0.01, 'result not moved to equity');
    await expectStatus(autoline('closeBooks', { period: date.slice(0, 7) }), 409);
    await expectStatus(autoline('addJournal', { date, reference: 'JE-LATE', description: 'x', entries: [{ accountCode: '622', debit: 1, credit: 0 }, { accountCode: '502', debit: 0, credit: 1 }] }), 409);
  });
  await test('screen still loads when the current month is closed', async () => {
    await act('processDaybook');
    await act('closePeriod', { period: today.slice(0, 7) });
    await expectStatus(get('/api/autoline?view=accounting'));
    await reopen();
  });

  module_('Opening balances');
  const balanceOf = async code => {
    const row = (await view('ledger')).trialBalance.find(r => r.account === code);
    return row ? row.debit - row.credit : 0;
  };
  const controlsAgree = async () => {
    const off = (await view('ledger')).controls.filter(c => Math.abs(c.variance) >= 0.05);
    assert(!off.length, JSON.stringify(off));
  };
  const debt = { customerId: 1, reference: 'OLD-9', amount: 5000, invoiceDate: '2025-03-01', dueDate: '2025-03-31', asOf: today };
  await test('old customer invoice: owed, aged, not sales, hidden from jobs', async () => {
    await reopen();
    const before = { debtors: await balanceOf('401'), sales: await balanceOf('711') };
    const kpi = (await expectStatus(get('/api/reports/financial?report=kpi'))).data.totalRevenue;
    await act('addCustomerBalance', debt);
    await expectStatus(autoline('addCustomerBalance', debt), 409);
    assert(Math.abs(await balanceOf('401') - before.debtors - 5000) < 0.01, 'debtors not raised');
    assert(Math.abs(await balanceOf('711') - before.sales) < 0.01, 'counted as sales');
    assert((await expectStatus(get('/api/reports/financial?report=kpi'))).data.totalRevenue === kpi, 'counted in revenue report');
    const invoice = (await accounting()).invoices.find(i => i.invoiceNumber === 'OB-1-OLD-9');
    assert(invoice.status === 'overdue' && invoice.date === '2025-03-01', JSON.stringify(invoice));
    const jobs = (await expectStatus(get('/api/jobs?pageSize=100'))).data;
    assert(!jobs.some(j => j.jobNumber.startsWith('OB-')), 'opening job listed');
    await controlsAgree();
    state.debtId = invoice.id;
  });
  await test('remove and re-enter; cannot remove once paid', async () => {
    const before = await balanceOf('401');
    await act('removeCustomerBalance', { invoiceId: state.debtId });
    assert(Math.abs(await balanceOf('401') - before + 5000) < 0.01, 'not reversed');
    await act('addCustomerBalance', debt);
    const invoice = (await accounting()).invoices.find(i => i.invoiceNumber === 'OB-1-OLD-9');
    await act('recordReceipt', { customerId: 1, invoiceId: invoice.id, amount: 1000, method: 'cash', date: today });
    await expectStatus(autoline('removeCustomerBalance', { invoiceId: invoice.id }), 409);
    await controlsAgree();
  });
  await test('old supplier invoice: owed and payable', async () => {
    const owed = { vendorName: 'Old Supplier', reference: 'F-1', amount: 800, invoiceDate: '2025-05-01', dueDate: '2025-06-01', asOf: today };
    await act('addSupplierBalance', owed);
    await expectStatus(autoline('addSupplierBalance', owed), 409);
    const bill = (await accounting()).bills.find(b => b.category === 'opening_balance');
    assert(bill.total === 800 && bill.vatAmount === 0 && bill.status === 'overdue', JSON.stringify(bill));
    await controlsAgree();
    await act('payBill', { source: 'expense', id: bill.id, amount: 300, method: 'cash', date: today });
    await expectStatus(autoline('removeSupplierBalance', { billId: bill.id }), 409);
    await controlsAgree();
  });
  await test('account figure is replaced, not added; overdraft allowed', async () => {
    const bank = await balanceOf('502');
    await act('setAccountBalance', { accountCode: '502', amount: 9000, asOf: today });
    await act('setAccountBalance', { accountCode: '502', amount: -250, asOf: today });
    assert(Math.abs(await balanceOf('502') - bank + 250) < 0.01, `bank moved ${await balanceOf('502') - bank}`);
    const figure = (await accounting()).opening.accounts.find(a => a.code === '502');
    assert(figure.amount === -250, `${figure.amount}`);
    await expectStatus(autoline('setAccountBalance', { accountCode: '401', amount: 1, asOf: today }), 409);
    await expectStatus(autoline('setAccountBalance', { accountCode: '701', amount: 1, asOf: today }), 409);
    await act('processDaybook');
  });

  module_('Reports, admin and pages');
  await test('financial, performance and compliance reports', async () => {
    for (const path of ['/api/reports/financial?report=kpi', '/api/reports/financial?report=profitability', '/api/reports/financial?report=aging', '/api/reports/financial?report=cashflow', '/api/metrics/performance?metric=dashboard', '/api/metrics/performance?metric=technician', '/api/reports/compliance?report=audit', '/api/reports/compliance?report=anomalies', '/api/reports/compliance?report=checklist']) {
      const r = await get(path);
      assert(r.status === 200, `${path}: ${r.status} ${r.text.slice(0, 200)}`);
    }
  });
  await test('branches', async () => { await expectStatus(get('/api/admin/branch')); });
  await test('pages render', async () => {
    for (const path of ['/', '/clocking', '/analytics']) {
      const r = await get(path);
      assert(r.status === 200, `${path}: ${r.status}`);
    }
  });
}

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
  env: { ...process.env, DATABASE_URL, NEXT_TELEMETRY_DISABLED: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', d => { serverLog += d; });
server.stderr.on('data', d => { serverLog += d; });

try {
  for (let i = 0; ; i++) {
    try { await fetch(BASE); break; } catch {
      if (i > 60) throw new Error(`server did not start\n${serverLog}`);
      await new Promise(r => setTimeout(r, 500));
    }
  }
  await db.connect();
  await resetDatabase();
  await run();
} finally {
  await db.end().catch(() => {});
  server.kill();
}

let last = '';
for (const r of results) {
  if (r.module !== last) console.log(`\n${(last = r.module)}`);
  console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `\n        ${r.message}`}`);
}
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
if (failed && process.env.SERVER_LOG) console.log(serverLog);
process.exitCode = failed ? 1 : 0;
