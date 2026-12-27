'use client';

import { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Search, Download, FileSpreadsheet,
  PlusCircle, TrendingUp, TrendingDown, AlertTriangle, CheckCircle,
  CreditCard, Phone, Mail, Calendar, ChevronRight,
  Clock, ReceiptText,
} from 'lucide-react';
import {
  type Invoice,
  type PaymentMethod,
} from '@/lib/chart-of-accounts';
import type { AccountingAct, CustomerProfile } from '@/hooks/useAccounting';

// ───────────────────────────────── types ──────────────────────────────────
/** Money received, as recorded against one invoice */
interface Receipt {
  id: string;
  date: string;
  amount: number;
  method: string;
  reference: string;
  invoiceNumber: string;
}

interface LedgerLine {
  date: string;
  ref: string;
  description: string;
  type: 'invoice' | 'receipt';
  debit: number;
  credit: number;
  balance: number;
  tag?: string;       // badge text
  tagColor?: string;
}

// ──────────────────────────────── constants ────────────────────────────────
const CUSTOMER_PROFILES: CustomerProfile[] = [
  { id: 1, name: 'João Silva',      email: 'joao.silva@email.com',      phone: '+244 923 456 789', address: 'Rua 1 de Agosto 45, Luanda',      taxId: '5417823001', creditLimit: 500000,  accountOpenDate: '2023-03-01' },
  { id: 2, name: 'Maria Santos',    email: 'maria.santos@email.com',    phone: '+244 912 333 444', address: 'Av. 21 de Janeiro 112, Luanda',   taxId: '5421119002', creditLimit: 300000,  accountOpenDate: '2023-06-15' },
  { id: 3, name: 'Carlos Ferreira', email: 'carlos.ferreira@email.com', phone: '+244 931 555 666', address: 'Av. Comandante Gika 78, Luanda',  taxId: '5430022003', creditLimit: 800000,  accountOpenDate: '2022-11-20' },
  { id: 4, name: 'Ana Rodrigues',   email: 'ana.rodrigues@email.com',   phone: '+244 944 777 888', address: 'Rua da Missão 22, Luanda',        taxId: '5411444004', creditLimit: 250000,  accountOpenDate: '2024-01-08' },
  { id: 5, name: 'Pedro Neto',      email: 'pedro.neto@email.com',      phone: '+244 921 999 000', address: 'Bairro Miramar, Vila 15, Luanda', taxId: '5445678005', creditLimit: 1000000, accountOpenDate: '2022-07-12' },
];

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash',          label: 'Cash'          },
  { value: 'bank_transfer', label: 'Bank Transfer'  },
  { value: 'card',          label: 'Card'           },
  { value: 'mobile_money',  label: 'Mobile Money'   },
  { value: 'cheque',        label: 'Cheque'         },
];

const fmtAOA = (n: number) =>
  n.toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kz';

const today = new Date().toISOString().split('T')[0];

function calcDaysOverdue(dueDate: string) {
  const diff = Math.floor((new Date(today).getTime() - new Date(dueDate).getTime()) / 86400000);
  return Math.max(0, diff);
}

function methodLabel(m: string) {
  return PAYMENT_METHODS.find(x => x.value === m)?.label ?? m;
}

const receiptsOf = (invoices: Invoice[]): Receipt[] =>
  invoices.flatMap(inv => inv.payments.map(p => ({
    id: String(p.id),
    date: p.date,
    amount: p.amount,
    method: p.method,
    reference: p.reference ?? String(p.id),
    invoiceNumber: inv.invoiceNumber,
  })));

/** Build the running ledger for one customer's invoices and receipts */
function buildLedger(invoices: Invoice[], receipts: Receipt[]): LedgerLine[] {
  const raw: Omit<LedgerLine, 'balance'>[] = [
    ...invoices.map(inv => ({
      date: inv.date,
      ref: inv.invoiceNumber,
      description: `Invoice${inv.jobNumber ? ` · ${inv.jobNumber}` : ''}`,
      type: 'invoice' as const,
      debit: inv.total,
      credit: 0,
      tag: inv.status === 'paid' ? 'Paid'
         : inv.status === 'partially_paid' ? 'Part Paid'
         : inv.status === 'overdue' ? `Overdue ${calcDaysOverdue(inv.dueDate)}d`
         : 'Open',
      tagColor: inv.status === 'paid' ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
              : inv.status === 'partially_paid' ? 'bg-amber-100 text-amber-700 border-amber-200'
              : inv.status === 'overdue' ? 'bg-red-100 text-red-700 border-red-200'
              : 'bg-blue-100 text-blue-700 border-blue-200',
    })),
    ...receipts.map(r => ({
      date: r.date,
      ref: r.reference,
      description: `Receipt · ${methodLabel(r.method)} — ${r.invoiceNumber}`,
      type: 'receipt' as const,
      debit: 0,
      credit: r.amount,
    })),
  ];

  // Chronological, invoices before receipts on the same date
  raw.sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'invoice' ? -1 : 1));

  let balance = 0;
  return raw.map(r => {
    balance += r.debit - r.credit;
    return { ...r, balance };
  });
}

// ──────────────────────────── Excel / PDF ─────────────────────────────────
function doExportExcel(
  profile: CustomerProfile,
  lines: LedgerLine[],
  invoices: Invoice[],
  receipts: Receipt[],
) {
  const wb = XLSX.utils.book_new();
  const totals = {
    debit:   lines.reduce((s, l) => s + l.debit,  0),
    credit:  lines.reduce((s, l) => s + l.credit, 0),
    balance: lines.length > 0 ? lines[lines.length - 1].balance : 0,
  };

  // Sheet 1 — Ledger
  const ws1 = XLSX.utils.aoa_to_sheet([
    [`Customer Current Account — ${profile.name}`],
    [`NIF: ${profile.taxId}  |  Phone: ${profile.phone}  |  Email: ${profile.email}`],
    [`Credit Limit: ${fmtAOA(profile.creditLimit)}  |  Statement Date: ${today}`],
    [],
    ['Date', 'Reference', 'Description', 'Type', 'Debit (AOA)', 'Credit (AOA)', 'Balance (AOA)', 'Status'],
    ...lines.map(l => [l.date, l.ref, l.description, l.type, l.debit || '', l.credit || '', l.balance, l.tag ?? '']),
    ['TOTALS', '', '', '', totals.debit, totals.credit, totals.balance, ''],
  ]);
  ws1['!cols'] = [12,20,44,10,18,18,22,14].map(w => ({ wch: w }));
  XLSX.utils.book_append_sheet(wb, ws1, 'Ledger');

  // Sheet 2 — Open invoices
  const openInvs = invoices.filter(inv => inv.status !== 'paid');
  const ws2 = XLSX.utils.aoa_to_sheet([
    ['Invoice No.', 'Date', 'Due Date', 'Total (AOA)', 'Paid (AOA)', 'Balance (AOA)', 'Days Overdue', 'Status'],
    ...openInvs.map(inv => [
      inv.invoiceNumber, inv.date, inv.dueDate,
      inv.total, inv.amountPaid, inv.balance,
      calcDaysOverdue(inv.dueDate), inv.status,
    ]),
    ['TOTAL', '', '', openInvs.reduce((s,i)=>s+i.total,0), openInvs.reduce((s,i)=>s+i.amountPaid,0), openInvs.reduce((s,i)=>s+i.balance,0), '', ''],
  ]);
  ws2['!cols'] = [18,12,12,18,16,18,14,16].map(w => ({ wch: w }));
  XLSX.utils.book_append_sheet(wb, ws2, 'Open Invoices');

  // Sheet 3 — Receipts
  const ws3 = XLSX.utils.aoa_to_sheet([
    ['Receipt Ref', 'Date', 'Method', 'Amount (AOA)', 'Invoice'],
    ...receipts.map(r => [r.reference, r.date, methodLabel(r.method), r.amount, r.invoiceNumber]),
  ]);
  ws3['!cols'] = [18,12,16,18,22].map(w => ({ wch: w }));
  XLSX.utils.book_append_sheet(wb, ws3, 'Receipts');

  XLSX.writeFile(wb, `CurrentAccount_${profile.name.replace(/\s+/g,'_')}_${today}.xlsx`);
}

function doExportPDF(
  profile: CustomerProfile,
  lines: LedgerLine[],
  totals: { debit: number; credit: number; balance: number },
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 25, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16); doc.setFont('helvetica','bold');
  doc.text('AutoGP Workshop', 14, 10);
  doc.setFontSize(10); doc.setFont('helvetica','normal');
  doc.text('Customer Current Account', 14, 17);
  doc.text(`Statement: ${today}`, 240, 10);
  doc.setTextColor(15,23,42);
  doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text(profile.name, 14, 34);
  doc.setFontSize(9); doc.setFont('helvetica','normal'); doc.setTextColor(71,85,105);
  doc.text(`NIF: ${profile.taxId}   Tel: ${profile.phone}   Email: ${profile.email}`, 14, 40);
  doc.text(`${profile.address}   Credit Limit: ${fmtAOA(profile.creditLimit)}`, 14, 45);

  const boxes = [
    { label: 'Total Charged', val: fmtAOA(totals.debit),   x: 14  },
    { label: 'Total Receipts', val: fmtAOA(totals.credit), x: 100 },
    { label: 'Balance Due',   val: fmtAOA(totals.balance), x: 186 },
  ];
  boxes.forEach(b => {
    doc.setFillColor(totals.balance > 0 && b.label === 'Balance Due' ? 254 : 240, totals.balance > 0 && b.label === 'Balance Due' ? 242 : 253, totals.balance > 0 && b.label === 'Balance Due' ? 242 : 244);
    doc.roundedRect(b.x, 50, 82, 16, 2, 2, 'F');
    doc.setFontSize(8); doc.setFont('helvetica','normal'); doc.setTextColor(71,85,105);
    doc.text(b.label, b.x+4, 56);
    doc.setFontSize(10); doc.setFont('helvetica','bold'); doc.setTextColor(15,23,42);
    doc.text(b.val, b.x+4, 63);
  });

  autoTable(doc, {
    startY: 70,
    head: [['Date','Reference','Description','Type','Debit (AOA)','Credit (AOA)','Balance (AOA)','Status']],
    body: lines.map(l => [
      l.date, l.ref, l.description,
      l.type === 'invoice' ? 'Invoice' : 'Receipt',
      l.debit  ? fmtAOA(l.debit)  : '—',
      l.credit ? fmtAOA(l.credit) : '—',
      fmtAOA(l.balance),
      l.tag ?? '',
    ]),
    foot: [['','','TOTALS','', fmtAOA(totals.debit), fmtAOA(totals.credit), fmtAOA(totals.balance),'']],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30,41,59], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [15,23,42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248,250,252] },
    columnStyles: {
      4: { halign: 'right', textColor: [239,68,68] },
      5: { halign: 'right', textColor: [16,185,129] },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });
  // Open PDF in new browser tab instead of downloading
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  window.open(url, '_blank');
  // Release memory after tab opens
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ═══════════════════════════════ COMPONENT ════════════════════════════════
export default function CustomerCurrentAccount({ customers, invoices: allInvoices, act }: {
  customers: CustomerProfile[];
  invoices: Invoice[];
  act: AccountingAct;
}) {
  const [search, setSearch]     = useState('');
  const [pickedId, setSelectedId] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo,   setDateTo]   = useState('');

  // Receipt form
  const [showReceiptDlg, setShowReceiptDlg] = useState(false);
  const [recAmount, setRecAmount] = useState('');
  const [recMethod, setRecMethod] = useState<PaymentMethod>('bank_transfer');
  const [recRef,    setRecRef]    = useState('');
  const [recDate,   setRecDate]   = useState(today);
  const [recInvoice, setRecInvoice] = useState('');
  const [recError,  setRecError]  = useState('');
  const [saving,    setSaving]    = useState(false);

  // open on a customer who has something to show
  const profile = customers.find(c => c.id === pickedId)
    ?? customers.find(c => allInvoices.some(i => i.customerId === c.id))
    ?? customers[0];

  const invoices = useMemo(() => allInvoices.filter(i => i.customerId === profile?.id), [allInvoices, profile?.id]);
  const custReceipts = useMemo(() => receiptsOf(invoices), [invoices]);
  const allLines = useMemo(() => buildLedger(invoices, custReceipts), [invoices, custReceipts]);

  const lines = useMemo(() => allLines.filter(l => {
    if (dateFrom && l.date < dateFrom) return false;
    if (dateTo   && l.date > dateTo)   return false;
    return true;
  }), [allLines, dateFrom, dateTo]);

  const totals = {
    debit:   lines.reduce((s, l) => s + l.debit,  0),
    credit:  lines.reduce((s, l) => s + l.credit, 0),
    balance: lines.length > 0 ? lines[lines.length - 1].balance : 0,
  };

  const openInvoices = invoices.filter(inv => inv.status !== 'paid');
  const owed = openInvoices.reduce((s, i) => s + i.balance, 0);
  const overdue = openInvoices.filter(i => i.status === 'overdue').reduce((s, i) => s + i.balance, 0);

  if (!profile) return <p className="py-8 text-center text-slate-400">No customers yet.</p>;

  const creditUsedPct = profile.creditLimit > 0
    ? Math.min(100, Math.round((owed / profile.creditLimit) * 100))
    : 0;

  const filteredProfiles = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase()),
  );

  const saveReceipt = async () => {
    setSaving(true);
    const failure = await act('recordReceipt', {
      customerId: profile.id,
      amount: parseFloat(recAmount),
      method: recMethod,
      date: recDate,
      reference: recRef,
      invoiceId: recInvoice ? Number(recInvoice) : undefined,
    });
    setSaving(false);
    if (failure) return setRecError(failure);
    setRecAmount(''); setRecRef(''); setRecInvoice('');
    setShowReceiptDlg(false);
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row gap-4">

        {/* ── Customer list sidebar ── */}
        <div className="w-full lg:w-64 flex-shrink-0 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search…" className="pl-9" />
          </div>
          <div className="border rounded-lg divide-y max-h-[420px] overflow-y-auto">
            {filteredProfiles.map(c => {
              const theirs = allInvoices.filter(i => i.customerId === c.id);
              const bal = theirs.reduce((s, i) => s + i.balance, 0);
              const hasOverdue = theirs.some(i => i.status === 'overdue');
              return (
                <button key={c.id} onClick={() => setSelectedId(c.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors ${
                    profile.id === c.id ? 'bg-blue-50 border-l-2 border-l-blue-600' : 'hover:bg-slate-50'
                  }`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {c.name.split(' ').map(w=>w[0]).join('').slice(0,2)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {bal > 0 ? <span className="text-red-600">{fmtAOA(bal)} due</span> : 'Settled'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                    {hasOverdue && <AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
                    <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Right panel ── */}
        <div className="flex-1 space-y-4 min-w-0">

          {/* Profile header */}
          <Card className="border-l-4 border-l-blue-500">
            <CardContent className="p-4">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                    {profile.name.split(' ').map(w=>w[0]).join('').slice(0,2)}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{profile.name}</h2>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-slate-500">
                      <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5"/>{profile.phone}</span>
                      <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5"/>{profile.email}</span>
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5"/>Since {profile.accountOpenDate}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{profile.address} · NIF: {profile.taxId}</div>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" variant="outline" onClick={() => doExportExcel(profile, lines, invoices, custReceipts)}>
                    <FileSpreadsheet className="h-4 w-4 mr-1.5 text-emerald-600"/>Excel
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => doExportPDF(profile, lines, totals)}>
                    <Download className="h-4 w-4 mr-1.5 text-blue-600"/>PDF
                  </Button>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={!openInvoices.length}
                    onClick={() => { setRecError(''); setShowReceiptDlg(true); }}>
                    <PlusCircle className="h-4 w-4 mr-1.5"/>Record Receipt
                  </Button>
                </div>
              </div>
              {/* Credit bar */}
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span className="flex items-center gap-1"><CreditCard className="h-3 w-3"/>Credit Limit: {fmtAOA(profile.creditLimit)}</span>
                  <span className={creditUsedPct>90?'text-red-600 font-semibold':creditUsedPct>70?'text-amber-600':'text-emerald-600'}>
                    {creditUsedPct}% used
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${creditUsedPct>90?'bg-red-500':creditUsedPct>70?'bg-amber-400':'bg-emerald-500'}`}
                    style={{width:`${creditUsedPct}%`}} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* KPI row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label:'Total Charged', val:fmtAOA(totals.debit),  icon:TrendingUp,    color:'text-red-500',    bg:'bg-white' },
              { label:'Total Receipts',val:fmtAOA(totals.credit), icon:TrendingDown,  color:'text-emerald-500',bg:'bg-white' },
              { label:'Balance Due',   val:fmtAOA(Math.max(0,totals.balance)), icon: totals.balance>0?AlertTriangle:CheckCircle,
                color:totals.balance>0?'text-red-500':'text-emerald-500',
                bg:totals.balance>0?'bg-red-50':'bg-emerald-50' },
              { label:'Overdue',       val:fmtAOA(overdue), icon:Clock,
                color:overdue>0?'text-amber-500':'text-slate-400',
                bg:overdue>0?'bg-amber-50':'bg-white' },
            ].map(k => (
              <Card key={k.label} className={k.bg}>
                <CardContent className="p-3 flex items-center gap-3">
                  <k.icon className={`h-8 w-8 flex-shrink-0 ${k.color}`} />
                  <div>
                    <div className="text-xs text-slate-500 font-medium">{k.label}</div>
                    <div className="text-base font-bold text-slate-900">{k.val}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Tabs */}
          <Tabs defaultValue="ledger">
            <TabsList>
              <TabsTrigger value="ledger">Account Ledger</TabsTrigger>
              <TabsTrigger value="receipts">Receipts</TabsTrigger>
              <TabsTrigger value="open">Open Invoices</TabsTrigger>
            </TabsList>

            {/* ── LEDGER ── */}
            <TabsContent value="ledger" className="mt-3 space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-slate-500">Period:</span>
                <Input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} className="w-38 h-8 text-sm"/>
                <span className="text-slate-400">→</span>
                <Input type="date" value={dateTo}   onChange={e=>setDateTo(e.target.value)}   className="w-38 h-8 text-sm"/>
                {(dateFrom||dateTo)&&<Button size="sm" variant="ghost" className="text-xs" onClick={()=>{setDateFrom('');setDateTo('');}}>Clear</Button>}
              </div>
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-900 text-white text-xs">
                        <th className="px-4 py-2.5 text-left">Date</th>
                        <th className="px-4 py-2.5 text-left">Reference</th>
                        <th className="px-4 py-2.5 text-left">Description</th>
                        <th className="px-4 py-2.5 text-right text-red-300">Debit</th>
                        <th className="px-4 py-2.5 text-right text-emerald-300">Credit</th>
                        <th className="px-4 py-2.5 text-right">Balance</th>
                        <th className="px-4 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lines.length === 0 && (
                        <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No transactions in this period.</td></tr>
                      )}
                      {lines.map((l, i) => (
                        <tr key={i} className={`hover:bg-slate-50 ${l.type==='receipt'?'bg-emerald-50/40':'bg-white'}`}>
                          <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{l.date}</td>
                          <td className="px-4 py-2.5 font-mono text-xs font-medium text-blue-700 whitespace-nowrap">{l.ref}</td>
                          <td className="px-4 py-2.5 text-slate-700 max-w-xs truncate">{l.description}</td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {l.debit>0?<span className="text-red-600 font-semibold">{fmtAOA(l.debit)}</span>:<span className="text-slate-200">—</span>}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {l.credit>0?<span className="text-emerald-600 font-semibold">{fmtAOA(l.credit)}</span>:<span className="text-slate-200">—</span>}
                          </td>
                          <td className={`px-4 py-2.5 text-right font-mono font-bold whitespace-nowrap ${l.balance>0?'text-slate-900':'text-emerald-600'}`}>
                            {fmtAOA(l.balance)}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            {l.tag&&<Badge className={`text-xs border ${l.tagColor}`}>{l.tag}</Badge>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {lines.length>0&&(
                      <tfoot>
                        <tr className="bg-slate-900 text-white font-semibold">
                          <td colSpan={3} className="px-4 py-3 text-sm">ACCOUNT TOTAL</td>
                          <td className="px-4 py-3 text-right font-mono text-red-300">{fmtAOA(totals.debit)}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-300">{fmtAOA(totals.credit)}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-lg">{fmtAOA(totals.balance)}</td>
                          <td/>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── RECEIPTS ── */}
            <TabsContent value="receipts" className="mt-3">
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-xs uppercase">
                        {['Date','Reference','Method','Invoice','Amount'].map(h=>(
                          <th key={h} className="px-4 py-2.5 text-left font-semibold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {custReceipts.length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                          <ReceiptText className="h-8 w-8 mx-auto mb-2 opacity-30"/>No receipts recorded yet.
                        </td></tr>
                      )}
                      {custReceipts.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 text-slate-600">{r.date}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{r.reference}</td>
                          <td className="px-4 py-2.5">{methodLabel(r.method)}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-blue-700">{r.invoiceNumber}</td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-600">{fmtAOA(r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── OPEN INVOICES ── */}
            <TabsContent value="open" className="mt-3">
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-xs uppercase">
                        {['Invoice','Date','Due Date','Total','Paid','Balance','Overdue','Status'].map(h=>(
                          <th key={h} className="px-4 py-2.5 text-left font-semibold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {openInvoices.length===0&&(
                        <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">All invoices settled.</td></tr>
                      )}
                      {openInvoices.map(inv=>{
                        const ovd = calcDaysOverdue(inv.dueDate);
                        return(
                          <tr key={inv.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono text-xs text-blue-700 font-semibold">{inv.invoiceNumber}</td>
                            <td className="px-4 py-2.5 text-slate-600">{inv.date}</td>
                            <td className="px-4 py-2.5 text-slate-600">{inv.dueDate}</td>
                            <td className="px-4 py-2.5 font-medium">{fmtAOA(inv.total)}</td>
                            <td className="px-4 py-2.5 text-emerald-600">{fmtAOA(inv.amountPaid)}</td>
                            <td className="px-4 py-2.5 font-bold text-red-700">{fmtAOA(inv.balance)}</td>
                            <td className="px-4 py-2.5">
                              {ovd>0?<span className="text-red-600 font-medium">{ovd}d</span>:<span className="text-emerald-600">—</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge className={`text-xs border ${
                                inv.status==='overdue'        ?'bg-red-100 text-red-700 border-red-200':
                                inv.status==='partially_paid' ?'bg-amber-100 text-amber-700 border-amber-200':
                                                               'bg-blue-100 text-blue-700 border-blue-200'
                              }`}>{inv.status.replace('_',' ')}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {openInvoices.length>0&&(
                      <tfoot>
                        <tr className="bg-slate-900 text-white font-semibold">
                          <td colSpan={3} className="px-4 py-3 text-sm">TOTAL OUTSTANDING</td>
                          <td className="px-4 py-3">{fmtAOA(openInvoices.reduce((s,i)=>s+i.total,0))}</td>
                          <td className="px-4 py-3 text-emerald-300">{fmtAOA(openInvoices.reduce((s,i)=>s+i.amountPaid,0))}</td>
                          <td className="px-4 py-3 text-red-300 font-bold">{fmtAOA(openInvoices.reduce((s,i)=>s+i.balance,0))}</td>
                          <td colSpan={2}/>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ══════════════ Record Receipt Dialog ══════════════ */}
      <Dialog open={showReceiptDlg} onOpenChange={o=>{if(!o)setShowReceiptDlg(false);}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-blue-600"/>
              Record Receipt — {profile.name}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500 -mt-2">
            The money is matched to the invoice you choose, or to the oldest ones first.
          </p>
          <div className="space-y-4 py-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Apply to</label>
              <select aria-label="Apply to" value={recInvoice} onChange={e=>setRecInvoice(e.target.value)}
                className="w-full h-10 rounded-md border border-slate-200 px-3 text-sm bg-white">
                <option value="">Oldest invoices first ({fmtAOA(owed)} owed)</option>
                {openInvoices.map(i=><option key={i.id} value={i.id}>{i.invoiceNumber} — {fmtAOA(i.balance)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Amount Received (AOA)</label>
              <Input aria-label="Amount Received" type="number" value={recAmount} onChange={e=>setRecAmount(e.target.value)}
                placeholder="0.00" min={0} autoFocus/>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
              <select value={recMethod} onChange={e=>setRecMethod(e.target.value as PaymentMethod)}
                className="w-full h-10 rounded-md border border-slate-200 px-3 text-sm bg-white">
                {PAYMENT_METHODS.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
              <Input type="date" value={recDate} onChange={e=>setRecDate(e.target.value)}/>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Reference / Receipt No.</label>
              <Input value={recRef} onChange={e=>setRecRef(e.target.value)} placeholder="e.g. TRF-20260322"/>
            </div>
          </div>
          {recError && <p role="alert" className="text-sm text-red-700">{recError}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={()=>setShowReceiptDlg(false)}>Cancel</Button>
            <Button onClick={saveReceipt} disabled={saving||!recAmount||parseFloat(recAmount)<=0}
              className="bg-blue-600 hover:bg-blue-700 text-white">
              Save Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
