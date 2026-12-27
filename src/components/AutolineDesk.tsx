'use client';

/**
 * Workshop Ledger: the aftersales and finance core modelled on Autoline
 * (Point of Sale, Purchase Control, Stock Checking, Nominal Ledger).
 */
import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Act = (action: string, body?: object) => Promise<any>;

const money = (n: number | string) =>
  Number(n).toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const selectClass = 'h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900';

const PROGRESS: Record<string, string> = {
  P: 'To pick', S: 'Backorder', R: 'Reserved', X: 'Issued', B: 'Booked', C: 'Complete',
};

function useView<T>(view: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const response = await fetch(`/api/autoline?view=${view}`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return setError(body.error || `Could not load (${response.status})`);
    setData(body);
  }, [view]);
  useEffect(() => { load(); }, [load]);

  const act: Act = useCallback(async (action, body = {}) => {
    setError('');
    const response = await fetch('/api/autoline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) setError(result.error || `Failed (${response.status})`);
    await load();
    return response.ok ? result.result ?? true : false;
  }, [load]);

  return { data, error, act };
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-slate-500">
            {head.map(h => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const Cell = ({ children }: { children?: React.ReactNode }) => <td className="px-2 py-2">{children}</td>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

const Problem = ({ message }: { message: string }) =>
  message ? <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">{message}</p> : null;

// ── Point of Sale ──────────────────────────────────────────────────────────

function Jobs() {
  const { data, error, act } = useView<any>('wip');
  const [jobId, setJobId] = useState<number | null>(null);
  const [form, setForm] = useState({ customerId: '', vehiclePlate: '' });
  const [part, setPart] = useState({ partId: '', quantity: '1' });
  const [labour, setLabour] = useState({ description: '', quantity: '1', unitPrice: '' });
  const [payment, setPayment] = useState({ amount: '', method: 'cash' });
  if (!data) return <><Problem message={error} /><p className="text-sm text-slate-500">Loading…</p></>;

  const job = data.jobs.find((j: any) => j.id === jobId);
  const open = job && !job.invoice && job.status !== 'cancelled';
  const paid = job?.invoice?.payments.reduce((s: number, p: any) => s + Number(p.amount), 0) ?? 0;
  const balance = job?.invoice ? Math.round((Number(job.invoice.total) - paid) * 100) / 100 : 0;

  return (
    <div className="space-y-4">
      <Problem message={error} />
      <Section title="Open a job">
        <div className="flex flex-wrap gap-2">
          <select aria-label="Customer" className={selectClass} value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value })}>
            <option value="">Customer…</option>
            {data.customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Input aria-label="Vehicle plate" placeholder="Vehicle plate" className="w-44" value={form.vehiclePlate} onChange={e => setForm({ ...form, vehiclePlate: e.target.value })} />
          <Button onClick={async () => {
            const created = await act('createJob', { customerId: Number(form.customerId), vehiclePlate: form.vehiclePlate });
            if (created) {
              setJobId(created.id);
              setForm({ customerId: '', vehiclePlate: '' });
            }
          }}>Open job</Button>
        </div>
      </Section>

      <Section title="Jobs">
        <Table head={['Job', 'Customer', 'Plate', 'Status', 'Total', '']}>
          {data.jobs.map((j: any) => (
            <tr key={j.id} className={`border-b ${j.id === jobId ? 'bg-blue-50' : ''}`}>
              <Cell><span className="font-mono">{j.jobNumber}</span></Cell>
              <Cell>{j.customerName}</Cell>
              <Cell>{j.vehiclePlate}</Cell>
              <Cell><Badge variant="outline">{j.invoice ? j.invoice.status.toLowerCase().replaceAll('_', ' ') : j.status}</Badge></Cell>
              <Cell>{money(j.total)}</Cell>
              <Cell><Button size="sm" variant="outline" onClick={() => setJobId(j.id)}>Open</Button></Cell>
            </tr>
          ))}
        </Table>
      </Section>

      {job && (
        <Section title={`${job.jobNumber} · ${job.customerName} · ${job.vehiclePlate}`}>
          <Table head={['Line', 'Qty', 'Price', 'Progress', 'Invoice', 'Actions']}>
            {job.wipLines.map((l: any) => (
              <tr key={l.id} className="border-b">
                <Cell>{l.description}</Cell>
                <Cell>{l.quantity}</Cell>
                <Cell>{money(l.unitPrice)}</Cell>
                <Cell>{PROGRESS[l.progress] ?? l.progress}</Cell>
                <Cell>{l.invStatus === 'X' ? 'Invoiced' : l.invStatus === 'H' ? 'Held' : 'To invoice'}</Cell>
                <Cell>
                  {open && l.invStatus !== 'X' && (
                    <div className="flex gap-1">
                      {l.type === 'part' && l.progress !== 'X' && <Button size="sm" onClick={() => act('issueLine', { lineId: l.id })}>Issue</Button>}
                      {l.type === 'labour' && l.progress !== 'C' && <Button size="sm" onClick={() => act('completeLine', { lineId: l.id })}>Complete</Button>}
                      <Button size="sm" variant="outline" onClick={() => act('holdLine', { lineId: l.id, held: l.invStatus !== 'H' })}>{l.invStatus === 'H' ? 'Release' : 'Hold'}</Button>
                      <Button size="sm" variant="outline" onClick={() => act('removeLine', { lineId: l.id })}>Remove</Button>
                    </div>
                  )}
                </Cell>
              </tr>
            ))}
          </Table>

          {open && (
            <>
              <div className="flex flex-wrap gap-2">
                <select aria-label="Part" className={selectClass} value={part.partId} onChange={e => setPart({ ...part, partId: e.target.value })}>
                  <option value="">Part…</option>
                  {data.parts.map((p: any) => <option key={p.id} value={p.id}>{p.partNumber} {p.name} ({p.currentStock} in stock)</option>)}
                </select>
                <Input aria-label="Part quantity" type="number" min="1" className="w-24" value={part.quantity} onChange={e => setPart({ ...part, quantity: e.target.value })} />
                <Button variant="outline" onClick={() => act('addLine', { jobId: job.id, type: 'part', partId: Number(part.partId), quantity: Number(part.quantity) })}>Add part</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Input aria-label="Labour description" placeholder="Labour description" className="w-64" value={labour.description} onChange={e => setLabour({ ...labour, description: e.target.value })} />
                <Input aria-label="Hours" type="number" min="0.1" step="0.1" className="w-24" value={labour.quantity} onChange={e => setLabour({ ...labour, quantity: e.target.value })} />
                <Input aria-label="Rate per hour" type="number" min="0" placeholder="Rate / hour" className="w-32" value={labour.unitPrice} onChange={e => setLabour({ ...labour, unitPrice: e.target.value })} />
                <Button variant="outline" onClick={async () => {
                  if (await act('addLine', { jobId: job.id, type: 'labour', description: labour.description, quantity: Number(labour.quantity), unitPrice: Number(labour.unitPrice) })) {
                    setLabour({ description: '', quantity: '1', unitPrice: '' });
                  }
                }}>Add labour</Button>
              </div>
              <Button onClick={() => act('invoiceJob', { jobId: job.id })}>Invoice job</Button>
            </>
          )}

          {job.invoice && (
            <div className="space-y-2">
              <p className="text-sm">
                {job.invoice.invoiceNumber}: total {money(job.invoice.total)} (IVA {money(job.invoice.taxAmount)}), balance {money(balance)}
              </p>
              {balance > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Input aria-label="Amount received" type="number" placeholder={String(balance)} className="w-40" value={payment.amount} onChange={e => setPayment({ ...payment, amount: e.target.value })} />
                  <select aria-label="Payment method" className={selectClass} value={payment.method} onChange={e => setPayment({ ...payment, method: e.target.value })}>
                    <option value="cash">Cash</option>
                    <option value="bank">Bank transfer</option>
                  </select>
                  <Button onClick={async () => {
                    if (await act('payInvoice', { invoiceId: job.invoice.id, amount: Number(payment.amount || balance), method: payment.method })) {
                      setPayment({ ...payment, amount: '' });
                    }
                  }}>Receive payment</Button>
                </div>
              )}
            </div>
          )}
        </Section>
      )}
    </div>
  );
}

// ── Purchase Control ───────────────────────────────────────────────────────

function Purchasing() {
  const { data, error, act } = useView<any>('purchasing');
  const [refs, setRefs] = useState<Record<number, { reference: string; net: string }>>({});
  if (!data) return <><Problem message={error} /><p className="text-sm text-slate-500">Loading…</p></>;

  const bySupplier = new Map<number, any[]>();
  for (const s of data.suggestions) bySupplier.set(s.supplierId, [...(bySupplier.get(s.supplierId) ?? []), s]);

  return (
    <div className="space-y-4">
      <Problem message={error} />
      <Section title="Suggested order">
        {!bySupplier.size && <p className="text-sm text-slate-500">No parts are at or below their reorder point.</p>}
        {[...bySupplier.entries()].map(([supplierId, lines]) => (
          <div key={supplierId} className="space-y-2">
            <p className="font-medium">{lines[0].supplierName}</p>
            <Table head={['Part', 'Stock', 'On order', 'Backorder', 'Order', 'Cost']}>
              {lines.map((l: any) => (
                <tr key={l.partId} className="border-b">
                  <Cell>{l.partNumber} {l.name}</Cell><Cell>{l.stock}</Cell><Cell>{l.onOrder}</Cell>
                  <Cell>{l.backorder}</Cell><Cell>{l.quantity}</Cell><Cell>{money(l.costPrice)}</Cell>
                </tr>
              ))}
            </Table>
            <Button size="sm" onClick={() => act('createOrder', { supplierId, lines: lines.map((l: any) => ({ partId: l.partId, quantity: l.quantity })) })}>Create order</Button>
          </div>
        ))}
      </Section>

      <Section title="Purchase orders">
        <Table head={['Order', 'Supplier', 'Lines', 'Value', 'Next step']}>
          {data.orders.map((o: any) => {
            const value = o.lines.reduce((s: number, l: any) => s + l.quantity * l.costPrice, 0);
            const entry = refs[o.id] ?? { reference: '', net: '' };
            return (
              <tr key={o.id} className="border-b align-top">
                <Cell><span className="font-mono">{o.poNumber}</span></Cell>
                <Cell>{o.supplier.name}</Cell>
                <Cell>{o.lines.map((l: any) => <div key={l.id}>{l.quantity} × {l.part.partNumber}</div>)}</Cell>
                <Cell>{money(value)}</Cell>
                <Cell>
                  {o.status === 'O' && <Button size="sm" onClick={() => act('receiveOrder', { orderId: o.id })}>Receive goods</Button>}
                  {o.status === 'R' && (
                    <div className="flex flex-wrap gap-2">
                      <Input aria-label="Supplier invoice number" placeholder="Invoice no." className="w-32" value={entry.reference} onChange={e => setRefs({ ...refs, [o.id]: { ...entry, reference: e.target.value } })} />
                      <Input aria-label="Net amount" type="number" placeholder={value.toFixed(2)} className="w-32" value={entry.net} onChange={e => setRefs({ ...refs, [o.id]: { ...entry, net: e.target.value } })} />
                      <Button size="sm" onClick={() => act('verifyInvoice', { orderId: o.id, reference: entry.reference, net: Number(entry.net || value) })}>Verify invoice</Button>
                    </div>
                  )}
                  {o.invoice?.status === '' && (
                    <Button size="sm" onClick={() => act('paySupplierInvoice', { invoiceId: o.invoice.id, method: 'bank' })}>Pay {money(o.invoice.total)}</Button>
                  )}
                  {o.invoice?.status === 'P' && <Badge variant="outline">paid</Badge>}
                </Cell>
              </tr>
            );
          })}
        </Table>
      </Section>
    </div>
  );
}

// ── Stock Checking ─────────────────────────────────────────────────────────

function StockCheck() {
  const { data, error, act } = useView<any>('stock');
  if (!data) return <><Problem message={error} /><p className="text-sm text-slate-500">Loading…</p></>;

  return (
    <div className="space-y-4">
      <Problem message={error} />
      <Section title="Stock check">
        {!data.check ? (
          <Button onClick={() => act('generateCheck')}>Generate count list</Button>
        ) : (
          <>
            <p className="text-sm text-slate-500">Quantities were frozen when the list was generated. Lines left blank are not changed.</p>
            <Table head={['Location', 'Part', 'Frozen', 'Counted']}>
              {data.check.lines.map((l: any) => (
                <tr key={l.id} className="border-b">
                  <Cell>{l.part.location}</Cell>
                  <Cell>{l.part.partNumber} {l.part.name}</Cell>
                  <Cell>{l.frozen}</Cell>
                  <Cell>
                    <Input aria-label={`Count for ${l.part.partNumber}`} type="number" min="0" className="w-24" defaultValue={l.counted ?? ''}
                      onBlur={e => e.target.value !== '' && act('enterCount', { lineId: l.id, counted: Number(e.target.value) })} />
                  </Cell>
                </tr>
              ))}
            </Table>
            <Button onClick={() => confirm('Post the differences to stock and the ledger?') && act('updateStock', { checkId: data.check.id })}>Update stock</Button>
          </>
        )}
      </Section>
      <Section title="Recent stock movements">
        <Table head={['Date', 'Part', 'Type', 'Qty', 'Reference']}>
          {data.movements.map((m: any) => (
            <tr key={m.id} className="border-b">
              <Cell>{m.date}</Cell><Cell>{m.partNumber}</Cell><Cell>{m.type}</Cell><Cell>{m.quantity}</Cell><Cell>{m.reference}</Cell>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

// ── Nominal Ledger ─────────────────────────────────────────────────────────

function Ledger() {
  const { data, error, act } = useView<any>('ledger');
  const [period, setPeriod] = useState('');
  if (!data) return <><Problem message={error} /><p className="text-sm text-slate-500">Loading…</p></>;

  return (
    <div className="space-y-4">
      <Problem message={error} />
      <Section title="Daybook and period end">
        <p className="text-sm">{data.waiting} posting line(s) waiting. Closed periods: {data.closedPeriods.join(', ') || 'none'}.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => act('processDaybook')}>Process daybook</Button>
          <Input aria-label="Period to close" type="month" className="w-48" value={period} onChange={e => setPeriod(e.target.value)} />
          <Button variant="outline" onClick={() => period && confirm(`Close ${period}? No more postings can be dated in it.`) && act('closePeriod', { period })}>Close period</Button>
        </div>
      </Section>
      <Section title="Control accounts">
        <Table head={['Account', 'Name', 'Ledger', 'Should be', 'Variance']}>
          {data.controls.map((c: any) => (
            <tr key={c.account} className="border-b">
              <Cell>{c.account}</Cell><Cell>{c.name}</Cell><Cell>{money(c.ledger)}</Cell><Cell>{money(c.expected)}</Cell>
              <Cell><span className={Math.abs(c.variance) < 0.05 ? 'text-green-700' : 'font-semibold text-red-700'}>{money(c.variance)}</span></Cell>
            </tr>
          ))}
        </Table>
      </Section>
      <Section title="Trial balance">
        <Table head={['Account', 'Name', 'Debit', 'Credit']}>
          {data.trialBalance.map((r: any) => (
            <tr key={r.account} className="border-b">
              <Cell>{r.account}</Cell><Cell>{r.name}</Cell><Cell>{r.debit ? money(r.debit) : ''}</Cell><Cell>{r.credit ? money(r.credit) : ''}</Cell>
            </tr>
          ))}
        </Table>
      </Section>
      <Section title="Latest postings">
        <Table head={['Reference', 'Module', 'Account', 'Debit', 'Credit', 'Daybook']}>
          {data.postings.map((p: any) => (
            <tr key={p.id} className="border-b">
              <Cell>{p.reference}</Cell><Cell>{p.module}</Cell><Cell>{p.account}</Cell><Cell>{money(p.debit)}</Cell>
              <Cell>{money(p.credit)}</Cell><Cell>{p.status === 'P' ? p.daybook : p.status === 'W' ? 'Withheld' : 'Waiting'}</Cell>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

export default function AutolineDesk() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold dark:text-white">Workshop Ledger</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">Job lines, purchasing, stock checking and the nominal ledger.</p>
      </div>
      <Tabs defaultValue="jobs">
        <TabsList>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="purchasing">Purchasing</TabsTrigger>
          <TabsTrigger value="stock">Stock check</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>
        <TabsContent value="jobs"><Jobs /></TabsContent>
        <TabsContent value="purchasing"><Purchasing /></TabsContent>
        <TabsContent value="stock"><StockCheck /></TabsContent>
        <TabsContent value="ledger"><Ledger /></TabsContent>
      </Tabs>
    </div>
  );
}
