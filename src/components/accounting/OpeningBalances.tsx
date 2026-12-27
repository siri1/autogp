'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OPENING_PREFIX } from '@/lib/chart-of-accounts';
import type { AccountingAct, AccountingData } from '@/hooks/useAccounting';

const fmt = (n: number) => `AOA ${n.toLocaleString('pt-AO', { minimumFractionDigits: 2 })}`;
const selectClass = 'h-9 rounded-md border border-slate-200 bg-white px-3 text-sm';
const EMPTY = { customerId: '', vendorName: '', reference: '', amount: '', invoiceDate: '', dueDate: '' };

function Section({ title, hint, total, children }: { title: string; hint: string; total?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500">{hint}</p>
        </div>
        {total !== undefined && <span className="font-semibold">{fmt(total)}</span>}
      </div>
      {children}
    </section>
  );
}

interface Item { id: number; who: string; reference: string; date: string; due: string; total: number; paid: number }

function Items({ rows, onRemove }: { rows: Item[]; onRemove: (id: number) => void }) {
  if (!rows.length) return <p className="text-sm text-slate-400">Nothing entered yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-slate-500">
            {['Name', 'Invoice no.', 'Invoice date', 'Due', 'Amount', 'Paid', ''].map((h, i) => <th key={i} className="px-2 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id} className="border-b">
              <td className="px-2 py-1.5">{r.who}</td>
              <td className="px-2 py-1.5 font-mono text-xs">{r.reference}</td>
              <td className="px-2 py-1.5">{r.date}</td>
              <td className="px-2 py-1.5">{r.due}</td>
              <td className="px-2 py-1.5">{fmt(r.total)}</td>
              <td className="px-2 py-1.5">{fmt(r.paid)}</td>
              <td className="px-2 py-1.5">
                {r.paid === 0 && <Button size="sm" variant="outline" onClick={() => onRemove(r.id)}>Remove</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function OpeningBalances({ data, act }: { data: AccountingData; act: AccountingAct }) {
  const [asOf, setAsOf] = useState(() => new Date().toISOString().slice(0, 10));
  const [debtor, setDebtor] = useState(EMPTY);
  const [creditor, setCreditor] = useState(EMPTY);
  const [figures, setFigures] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const run = async (action: string, body: object, done?: () => void) => {
    setSaving(true);
    const failure = await act(action, body);
    setSaving(false);
    setError(failure ?? '');
    if (!failure) done?.();
  };

  const owedToYou: Item[] = data.invoices
    .filter(i => i.invoiceNumber.startsWith(OPENING_PREFIX))
    .map(i => ({ id: i.id, who: i.customerName, reference: i.jobNumber ?? '', date: i.date, due: i.dueDate, total: i.total, paid: i.amountPaid }));
  const owedByYou: Item[] = data.bills
    .filter(b => b.category === 'opening_balance')
    .map(b => ({ id: b.id, who: b.vendorName, reference: b.description.replace('Opening balance ', ''), date: b.date, due: b.dueDate, total: b.total, paid: b.amountPaid }));
  const sum = (rows: Item[]) => rows.reduce((s, r) => s + r.total, 0);

  const itemFields = (form: typeof EMPTY, set: (f: typeof EMPTY) => void, who: string) => (
    <>
      <Input aria-label={`${who} invoice number`} placeholder="Invoice no." className="w-32" value={form.reference} onChange={e => set({ ...form, reference: e.target.value })} />
      <label className="text-xs text-slate-500">Invoice date
        <Input aria-label={`${who} invoice date`} type="date" className="w-40" value={form.invoiceDate} onChange={e => set({ ...form, invoiceDate: e.target.value })} />
      </label>
      <label className="text-xs text-slate-500">Due date
        <Input aria-label={`${who} due date`} type="date" className="w-40" value={form.dueDate} onChange={e => set({ ...form, dueDate: e.target.value })} />
      </label>
      <Input aria-label={`${who} amount owed`} type="number" min="0" placeholder="Still owed" className="w-36" value={form.amount} onChange={e => set({ ...form, amount: e.target.value })} />
    </>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        What you owned and owed on the day you started using these books. Enter each unpaid invoice with the amount
        still owed, including tax. The other side of every entry goes to Capital (101).
      </p>
      <label className="block text-sm font-medium text-slate-700">
        Opening date
        <Input aria-label="Opening date" type="date" className="w-44" value={asOf} onChange={e => setAsOf(e.target.value)} />
      </label>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <Section title="Customers who owe you" hint="These can be received against like any invoice." total={sum(owedToYou)}>
        <div className="flex flex-wrap items-end gap-2">
          <select aria-label="Customer owing" className={selectClass} value={debtor.customerId} onChange={e => setDebtor({ ...debtor, customerId: e.target.value })}>
            <option value="">Customer…</option>
            {data.customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {itemFields(debtor, setDebtor, 'Customer')}
          <Button disabled={saving} onClick={() => run('addCustomerBalance', { ...debtor, customerId: Number(debtor.customerId), amount: Number(debtor.amount), asOf },
            () => setDebtor({ ...EMPTY, customerId: debtor.customerId }))}>Add customer invoice</Button>
        </div>
        <Items rows={owedToYou} onRemove={invoiceId => run('removeCustomerBalance', { invoiceId })} />
      </Section>

      <Section title="Suppliers you owe" hint="These are paid from the Bills (AP) tab." total={sum(owedByYou)}>
        <div className="flex flex-wrap items-end gap-2">
          <Input aria-label="Supplier owed" placeholder="Supplier name" className="w-48" value={creditor.vendorName} onChange={e => setCreditor({ ...creditor, vendorName: e.target.value })} />
          {itemFields(creditor, setCreditor, 'Supplier')}
          <Button disabled={saving} onClick={() => run('addSupplierBalance', { ...creditor, amount: Number(creditor.amount), asOf },
            () => setCreditor({ ...EMPTY, vendorName: creditor.vendorName }))}>Add supplier invoice</Button>
        </div>
        <Items rows={owedByYou} onRemove={billId => run('removeSupplierBalance', { billId })} />
      </Section>

      <Section title="Cash, bank and other accounts" hint="One figure per account. Saving again replaces it. An overdraft is a negative bank figure.">
        <div className="divide-y">
          {data.opening.accounts.map(a => (
            <div key={a.code} className="flex flex-wrap items-center gap-3 py-1.5">
              <span className="w-72 text-sm"><span className="font-mono">{a.code}</span> {a.name}</span>
              <span className="w-40 text-right text-sm">{fmt(a.amount)}</span>
              <Input aria-label={`Opening figure for ${a.code}`} type="number" placeholder="New figure" className="w-36"
                value={figures[a.code] ?? ''} onChange={e => setFigures({ ...figures, [a.code]: e.target.value })} />
              <Button size="sm" variant="outline" disabled={saving || !figures[a.code]}
                onClick={() => run('setAccountBalance', { accountCode: a.code, amount: Number(figures[a.code]), asOf },
                  () => setFigures(f => ({ ...f, [a.code]: '' })))}>Save</Button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Stock" hint="Enter parts with their quantity and cost on the Parts & Inventory screen; the value posts by itself." total={data.opening.stockValue}>
        <p className="text-sm text-slate-500">Do not enter stock here or as a journal, or it would be counted twice.</p>
      </Section>
    </div>
  );
}
