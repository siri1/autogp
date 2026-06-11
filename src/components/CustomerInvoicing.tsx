"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  DollarSign, Clock, CheckCircle2, AlertCircle, TrendingUp, FileText,
  Download, Mail, MoreVertical, Plus, X, Calendar,
} from 'lucide-react';
import JobCardPreviewModal from '@/components/JobCardPreviewModal';
import PaymentRecordingDialog from '@/components/PaymentRecordingDialog';
import CashPaymentModal from '@/components/invoicing/CashPaymentModal';
import CreditPostModal from '@/components/invoicing/CreditPostModal';
import { quickExcelExport } from '@/lib/advanced-excel-export';

interface Invoice {
  id: number;
  invoiceNumber: string;
  jobId: number;
  customerId: number;
  customerName: string;
  jobNumber: string;
  amount: number;
  taxAmount: number;
  total: number;
  issuedAt: string | Date;
  dueDate: string | Date;
  status: 'PENDING_PAYMENT' | 'PAID' | 'POSTED_TO_ACCOUNT' | 'CANCELLED' | 'paid' | 'pending' | 'overdue';
  paymentDate?: string;
  paymentMethod?: string;
  notes?: string;
  vehicleReg?: string;
}

interface Job {
  id: number;
  jobNumber: string;
  customerId: number;
  customerName: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  status: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  actualCompletionDate?: string;
}

interface CreditAccount {
  id: number;
  customerId: number;
  customerName: string;
  creditLimit: number;
  currentBalance: number;
  paymentTerms: string;
  invoices: Invoice[];
  totalOutstanding: number;
}

interface PaymentRecord {
  id: number;
  invoiceId: number;
  amount: number;
  date: string;
  method: string;
  reference: string;
}

const SAMPLE_INVOICES: Invoice[] = [
  {
    id: 1,
    invoiceNumber: 'INV-2026-0001',
    jobId: 1,
    customerId: 1,
    customerName: 'John Smith',
    jobNumber: 'JOB-2026-0001',
    amount: 1500,
    taxAmount: 210,
    total: 1710,
    issuedAt: '2026-04-28',
    dueDate: '2026-05-28',
    status: 'paid',
    paymentDate: '2026-05-01',
    paymentMethod: 'cash',
  },
  {
    id: 2,
    invoiceNumber: 'INV-2026-0002',
    jobId: 2,
    customerId: 2,
    customerName: 'ACME Logistics',
    jobNumber: 'JOB-2026-0002',
    amount: 2000,
    taxAmount: 280,
    total: 2280,
    issuedAt: '2026-04-25',
    dueDate: '2026-05-25',
    status: 'overdue',
  },
  {
    id: 3,
    invoiceNumber: 'INV-2026-0003',
    jobId: 3,
    customerId: 3,
    customerName: 'Maria Costa',
    jobNumber: 'JOB-2026-0003',
    amount: 1200,
    taxAmount: 168,
    total: 1368,
    issuedAt: '2026-04-30',
    dueDate: '2026-05-30',
    status: 'pending',
  },
  {
    id: 4,
    invoiceNumber: 'INV-2026-0004',
    jobId: 4,
    customerId: 2,
    customerName: 'ACME Logistics',
    jobNumber: 'JOB-2026-0004',
    amount: 1800,
    taxAmount: 252,
    total: 2052,
    issuedAt: '2026-04-26',
    dueDate: '2026-05-26',
    status: 'overdue',
  },
];

const SAMPLE_CREDIT_ACCOUNTS: CreditAccount[] = [
  {
    id: 1,
    customerId: 2,
    customerName: 'ACME Logistics',
    creditLimit: 100000,
    currentBalance: 4332,
    paymentTerms: 'Net 30',
    invoices: SAMPLE_INVOICES.filter(inv => inv.customerId === 2),
    totalOutstanding: 4332,
  },
  {
    id: 2,
    customerId: 4,
    customerName: 'City Taxi Services',
    creditLimit: 50000,
    currentBalance: 8500,
    paymentTerms: 'Net 15',
    invoices: [
      {
        id: 5,
        invoiceNumber: 'INV-2026-0005',
        jobId: 5,
        customerId: 4,
        customerName: 'City Taxi Services',
        jobNumber: 'JOB-2026-0005',
        amount: 4000,
        taxAmount: 560,
        total: 4560,
        issuedAt: '2026-04-20',
        dueDate: '2026-05-05',
        status: 'overdue',
      },
      {
        id: 6,
        invoiceNumber: 'INV-2026-0006',
        jobId: 6,
        customerId: 4,
        customerName: 'City Taxi Services',
        jobNumber: 'JOB-2026-0006',
        amount: 3800,
        taxAmount: 532,
        total: 4332,
        issuedAt: '2026-04-28',
        dueDate: '2026-05-13',
        status: 'pending',
      },
    ],
    totalOutstanding: 8500,
  },
];

export default function CustomerInvoicing() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [jobsReadyForInvoicing, setJobsReadyForInvoicing] = useState<Job[]>([]);
  const [creditAccounts, setCreditAccounts] = useState<CreditAccount[]>(SAMPLE_CREDIT_ACCOUNTS);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showCreateInvoiceDialog, setShowCreateInvoiceDialog] = useState(false);
  const [showJobCardPreview, setShowJobCardPreview] = useState(false);
  const [selectedJobCardId, setSelectedJobCardId] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [showCashPayment, setShowCashPayment] = useState(false);
  const [showCreditPost, setShowCreditPost] = useState(false);
  const [selectedCustomerForPayment, setSelectedCustomerForPayment] = useState<any>(null);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const [invoicesRes, jobsRes] = await Promise.all([
          fetch('/api/invoices'),
          fetch('/api/jobs/ready-for-invoicing')
        ]);

        if (invoicesRes.ok) {
          const data = await invoicesRes.json();
          setInvoices(data);
        }

        if (jobsRes.ok) {
          const data = await jobsRes.json();
          setJobsReadyForInvoicing(data);
        }
      } catch (err) {
        console.error('Error fetching invoicing data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const formatDate = (date: string | Date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  };

  const generateInvoiceNumber = () => {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const num = String(invoices.length + 1).padStart(4, '0');
    return `INV-${year}${month}-${num}`;
  };

  const createInvoice = async () => {
    if (!selectedJob) return;

    try {
      const newInvoiceNumber = generateInvoiceNumber();
      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: newInvoiceNumber,
          jobId: selectedJob.id,
          customerId: selectedJob.customerId,
          customerName: selectedJob.customerName,
          jobNumber: selectedJob.jobNumber,
          amount: selectedJob.subtotal,
          taxAmount: selectedJob.vatAmount,
          total: selectedJob.total,
          dueDate: new Date(Date.now() + 30 * 86400000).toISOString()
        })
      });

      if (response.ok) {
        const newInvoice = await response.json();
        setInvoices(prev => [newInvoice, ...prev]);
        setJobsReadyForInvoicing(prev => prev.filter(j => j.id !== selectedJob.id));
        setShowCreateInvoiceDialog(false);
        setSelectedJob(null);
        setInvoiceNumber('');
      }
    } catch (err) {
      console.error('Error creating invoice:', err);
    }
  };

  const pendingInvoices = invoices.filter(inv =>
    inv.status === 'PENDING_PAYMENT' || inv.status === 'pending'
  );
  const overdue = invoices.filter(inv => {
    // Mark as overdue if PENDING_PAYMENT and past due date
    if ((inv.status === 'PENDING_PAYMENT' || inv.status === 'pending') && inv.dueDate) {
      return new Date(inv.dueDate) < new Date();
    }
    return inv.status === 'overdue';
  });
  const paid = invoices.filter(inv =>
    inv.status === 'PAID' || inv.status === 'paid' || inv.status === 'POSTED_TO_ACCOUNT'
  );

  const totalOutstanding = invoices
    .filter(inv =>
      inv.status === 'pending' ||
      inv.status === 'overdue' ||
      inv.status === 'PENDING_PAYMENT'
    )
    .reduce((sum, inv) => sum + inv.total, 0);

  const handlePaymentRecorded = (payment: any) => {
    // Refresh invoices from database
    fetch('/api/invoices')
      .then(r => r.json())
      .then(data => setInvoices(data))
      .catch(err => console.error('Error refreshing invoices:', err));

    // Close dialog and reset state
    setShowPaymentDialog(false);
    setPaymentAmount('');
    setPaymentRef('');
    setSelectedInvoice(null);
  };

  const handleRecordPayment = async (inv: Invoice) => {
    try {
      const res = await fetch(`/api/customers/${inv.customerId}/account`);
      const accountData = res.ok ? await res.json() : null;

      const invoiceForPayment = {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customerName,
        jobNumber: inv.jobNumber,
        total: inv.total,
        vehicleReg: inv.vehicleReg,
        customerId: inv.customerId,
      };

      setSelectedInvoiceForPayment(invoiceForPayment);
      setSelectedCustomerForPayment(
        accountData
          ? { id: inv.customerId, name: inv.customerName, ...accountData }
          : { id: inv.customerId, name: inv.customerName }
      );

      if (accountData?.customerType === 'CREDIT') {
        setShowCreditPost(true);
      } else {
        setShowCashPayment(true);
      }
    } catch (err) {
      console.error('Error fetching customer for payment:', err);
      // Fallback: open cash payment modal
      setSelectedInvoiceForPayment({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customerName,
        jobNumber: inv.jobNumber,
        total: inv.total,
      });
      setShowCashPayment(true);
    }
  };

  const fmtAOA = (value: number) => {
    try {
      return `AOA ${value.toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } catch {
      return `AOA ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
  };

  const downloadStatement = async (account: CreditAccount) => {
    try {
      const response = await fetch(`/api/customers/${account.id}/account`);
      if (!response.ok) {
        alert('Failed to fetch customer account data');
        return;
      }
      const accountData = await response.json();
      const invoices = accountData.invoices || [];

      const headers = ['Invoice No.', 'Issue Date', 'Due Date', 'Amount (AOA)', 'Paid (AOA)', 'Balance (AOA)', 'Status'];

      // Prepare statement rows as array of arrays
      const statementRows: any[][] = invoices.map((inv: any) => [
        inv.invoiceNumber,
        new Date(inv.issuedAt).toLocaleDateString('pt-AO'),
        inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('pt-AO') : '-',
        inv.amount || inv.total,
        inv.paymentDate ? (inv.amount || inv.total) : 0,
        inv.paymentDate ? 0 : (inv.amount || inv.total),
        inv.status
      ]);

      // Add total row
      const totalAmount = invoices.reduce((sum: number, inv: any) => sum + (inv.amount || inv.total || 0), 0);
      const totalPaid = invoices.filter((inv: any) => inv.paymentDate).reduce((sum: number, inv: any) => sum + (inv.amount || inv.total || 0), 0);
      const totalBalance = totalAmount - totalPaid;

      statementRows.push([
        'TOTAL',
        '',
        '',
        totalAmount,
        totalPaid,
        totalBalance,
        ''
      ]);

      quickExcelExport(
        `${account.customerName} - Account Statement`,
        headers,
        statementRows,
        `Statement-${account.customerName.replace(/\s+/g, '_')}-${new Date().toISOString().split('T')[0]}.xlsx`
      );
    } catch (e) {
      console.error('Failed to download statement:', e);
      alert('Failed to download statement');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 flex items-center gap-3">
            <DollarSign className="h-8 w-8 text-green-600" />
            Customer Invoicing
          </h1>
          <p className="text-slate-600 mt-1">Track payments, manage credit accounts, monitor outstanding balances</p>
        </div>
        <Button
          onClick={() => setShowCreateInvoiceDialog(true)}
          className="bg-green-600 hover:bg-green-700 text-white gap-2"
          disabled={jobsReadyForInvoicing.length === 0}
        >
          <Plus className="h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-4">
            <p className="text-xs text-green-700 mb-1">Total Paid</p>
            <p className="text-2xl font-bold text-green-900">
              {fmtAOA(paid.reduce((sum, inv) => sum + inv.total, 0))}
            </p>
            <Badge className="mt-2 bg-green-100 text-green-700">{paid.length} invoices</Badge>
          </CardContent>
        </Card>

        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="pt-4">
            <p className="text-xs text-amber-700 mb-1">Pending Payment</p>
            <p className="text-2xl font-bold text-amber-900">
              {fmtAOA(pendingInvoices.reduce((sum, inv) => sum + inv.total, 0))}
            </p>
            <Badge className="mt-2 bg-amber-100 text-amber-700">{pendingInvoices.length} invoices</Badge>
          </CardContent>
        </Card>

        <Card className="bg-red-50 border-red-200">
          <CardContent className="pt-4">
            <p className="text-xs text-red-700 mb-1">Overdue Payment</p>
            <p className="text-2xl font-bold text-red-900">
              {fmtAOA(overdue.reduce((sum, inv) => sum + inv.total, 0))}
            </p>
            <Badge className="mt-2 bg-red-100 text-red-700">{overdue.length} invoices</Badge>
          </CardContent>
        </Card>

        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-4">
            <p className="text-xs text-blue-700 mb-1">Total Outstanding</p>
            <p className="text-2xl font-bold text-blue-900">{fmtAOA(totalOutstanding)}</p>
            <Badge className="mt-2 bg-blue-100 text-blue-700">Action required</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="ready" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="ready" className="flex items-center gap-1">
            <Plus className="h-4 w-4" />
            Ready ({jobsReadyForInvoicing.length})
          </TabsTrigger>
          <TabsTrigger value="pending" className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            Pending ({pendingInvoices.length})
          </TabsTrigger>
          <TabsTrigger value="overdue" className="flex items-center gap-1">
            <AlertCircle className="h-4 w-4" />
            Overdue ({overdue.length})
          </TabsTrigger>
          <TabsTrigger value="paid" className="flex items-center gap-1">
            <CheckCircle2 className="h-4 w-4" />
            Paid ({paid.length})
          </TabsTrigger>
          <TabsTrigger value="credit" className="flex items-center gap-1">
            <TrendingUp className="h-4 w-4" />
            Credit Accounts
          </TabsTrigger>
        </TabsList>

        {/* READY FOR INVOICING */}
        <TabsContent value="ready">
          <Card>
            <CardContent className="p-0">
              {jobsReadyForInvoicing.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-400" />
                  <p>No jobs ready for invoicing</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="px-4 py-3 text-left">Job</th>
                        <th className="px-4 py-3 text-left">Customer</th>
                        <th className="px-4 py-3 text-left">Vehicle</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-left">Completed</th>
                        <th className="px-4 py-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {jobsReadyForInvoicing.map(job => (
                        <tr key={job.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-semibold text-blue-700">{job.jobNumber}</td>
                          <td className="px-4 py-3">{job.customerName}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {job.vehicleMake} {job.vehicleModel}
                          </td>
                          <td className="px-4 py-3 text-right font-bold">{fmtAOA(job.total)}</td>
                          <td className="px-4 py-3">
                            {job.actualCompletionDate && formatDate(job.actualCompletionDate)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => {
                                setSelectedJob(job);
                                setShowCreateInvoiceDialog(true);
                              }}
                              className="text-xs bg-green-600 hover:bg-green-700"
                            >
                              Create Invoice
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* PENDING INVOICES */}
        <TabsContent value="pending">
          <Card>
            <CardContent className="p-0">
              {pendingInvoices.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-400" />
                  <p>All invoices have been paid!</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="px-4 py-3 text-left">Invoice</th>
                        <th className="px-4 py-3 text-left">Customer</th>
                        <th className="px-4 py-3 text-left">Job</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-left">Due Date</th>
                        <th className="px-4 py-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {pendingInvoices.map(inv => (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-semibold text-blue-700">{inv.invoiceNumber}</td>
                          <td className="px-4 py-3">{inv.customerName}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{inv.jobNumber}</td>
                          <td className="px-4 py-3 text-right font-bold">{fmtAOA(inv.total)}</td>
                          <td className="px-4 py-3 flex items-center gap-1">
                            <Calendar className="h-4 w-4 text-slate-400" />
                            {formatDate(inv.dueDate)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex gap-1 justify-center flex-wrap">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedJobCardId(inv.jobId);
                                  setShowJobCardPreview(true);
                                }}
                                className="text-xs text-blue-600 hover:text-blue-700"
                              >
                                View Card
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRecordPayment(inv)}
                                className="text-xs"
                              >
                                Record Payment
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* OVERDUE INVOICES */}
        <TabsContent value="overdue">
          <Card>
            <CardContent className="p-0">
              {overdue.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-400" />
                  <p>No overdue invoices!</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-red-50 border-b border-red-200">
                      <tr>
                        <th className="px-4 py-3 text-left">Invoice</th>
                        <th className="px-4 py-3 text-left">Customer</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-left">Days Overdue</th>
                        <th className="px-4 py-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {overdue.map(inv => {
                        const daysOverdue = Math.max(0, Math.floor(
                          (new Date().getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24)
                        ));
                        return (
                          <tr key={inv.id} className="hover:bg-red-50 bg-red-50/30">
                            <td className="px-4 py-3 font-mono font-semibold text-red-700">{inv.invoiceNumber}</td>
                            <td className="px-4 py-3 font-medium">{inv.customerName}</td>
                            <td className="px-4 py-3 text-right font-bold text-red-700">{fmtAOA(inv.total)}</td>
                            <td className="px-4 py-3">
                              <Badge className="bg-red-100 text-red-700">{daysOverdue} days</Badge>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="flex gap-1 justify-center flex-wrap">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedJobCardId(inv.jobId);
                                    setShowJobCardPreview(true);
                                  }}
                                  className="text-xs text-blue-600 hover:text-blue-700"
                                >
                                  View Card
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-xs border-red-300 text-red-700"
                                  onClick={() => handleRecordPayment(inv)}
                                >
                                  Record Payment
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-xs text-blue-600"
                                >
                                  <Mail className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* PAID INVOICES */}
        <TabsContent value="paid">
          <Card>
            <CardContent className="p-0">
              {paid.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  <FileText className="h-10 w-10 mx-auto mb-3" />
                  <p>No paid invoices yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-green-50 border-b border-green-200">
                      <tr>
                        <th className="px-4 py-3 text-left">Invoice</th>
                        <th className="px-4 py-3 text-left">Customer</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-left">Payment Date</th>
                        <th className="px-4 py-3 text-left">Method</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {paid.map(inv => (
                        <tr key={inv.id} className="hover:bg-green-50/50">
                          <td className="px-4 py-3 font-mono font-semibold text-green-700">{inv.invoiceNumber}</td>
                          <td className="px-4 py-3">{inv.customerName}</td>
                          <td className="px-4 py-3 text-right font-bold">{fmtAOA(inv.total)}</td>
                          <td className="px-4 py-3">{inv.paymentDate}</td>
                          <td className="px-4 py-3">
                            <Badge className="bg-slate-100 text-slate-700 capitalize">
                              {inv.paymentMethod || 'unknown'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* CREDIT ACCOUNTS */}
        <TabsContent value="credit">
          <div className="space-y-4">
            {creditAccounts.map(account => (
              <Card key={account.id} className="border-blue-200">
                <CardHeader className="bg-blue-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{account.customerName}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-blue-100 text-blue-700">{account.paymentTerms}</Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadStatement(account)}
                        className="flex items-center gap-1"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Statement
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <p className="text-xs text-slate-600 mb-1">Credit Limit</p>
                      <p className="text-lg font-bold text-blue-900">{fmtAOA(account.creditLimit)}</p>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg">
                      <p className="text-xs text-slate-600 mb-1">Outstanding Balance</p>
                      <p className="text-lg font-bold text-red-900">{fmtAOA(account.currentBalance)}</p>
                    </div>
                    <div className="p-4 bg-green-50 rounded-lg">
                      <p className="text-xs text-slate-600 mb-1">Available Credit</p>
                      <p className="text-lg font-bold text-green-900">
                        {fmtAOA(account.creditLimit - account.currentBalance)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-semibold text-sm text-slate-900">Outstanding Invoices</h4>
                    {account.invoices.length === 0 ? (
                      <p className="text-sm text-slate-500">No outstanding invoices</p>
                    ) : (
                      <div className="space-y-2">
                        {account.invoices.map(inv => (
                          <div key={inv.id} className="flex items-center justify-between p-3 bg-slate-50 rounded">
                            <div className="flex-1">
                              <p className="font-mono font-semibold text-sm">{inv.invoiceNumber}</p>
                              <p className="text-xs text-slate-500">{inv.jobNumber}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-sm">{fmtAOA(inv.total)}</p>
                              <Badge className={`text-xs mt-1 ${
                                inv.status === 'overdue'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}>
                                {inv.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Create Invoice Dialog */}
      <Dialog open={showCreateInvoiceDialog} onOpenChange={setShowCreateInvoiceDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Invoice</DialogTitle>
          </DialogHeader>

          {selectedJob && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Job:</span>
                  <span className="font-mono font-bold">{selectedJob.jobNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Customer:</span>
                  <span className="font-semibold">{selectedJob.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Vehicle:</span>
                  <span className="font-semibold">
                    {selectedJob.vehicleMake} {selectedJob.vehicleModel}
                  </span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-slate-600">Subtotal:</span>
                  <span className="font-bold">{fmtAOA(selectedJob.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">VAT (14%):</span>
                  <span className="font-bold">{fmtAOA(selectedJob.vatAmount)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base">
                  <span className="text-slate-600 font-semibold">Total:</span>
                  <span className="font-bold text-lg">{fmtAOA(selectedJob.total)}</span>
                </div>
              </div>

              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-xs text-blue-700">
                  An invoice will be created for this job and marked as "Pending Payment".
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowCreateInvoiceDialog(false);
              setSelectedJob(null);
            }}>
              Cancel
            </Button>
            <Button onClick={createInvoice} className="bg-green-600 hover:bg-green-700 text-white" disabled={isLoading}>
              {isLoading ? 'Creating...' : 'Create Invoice'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Recording Dialog */}
      <PaymentRecordingDialog
        isOpen={showPaymentDialog}
        onClose={() => setShowPaymentDialog(false)}
        invoice={selectedInvoice}
        onPaymentRecorded={handlePaymentRecorded}
      />

      {/* Job Card Preview Modal */}
      <JobCardPreviewModal
        jobId={selectedJobCardId}
        isOpen={showJobCardPreview}
        onClose={() => {
          setShowJobCardPreview(false);
          setSelectedJobCardId(null);
        }}
        showInvoiceButton={true}
        onInvoiceCreated={async (invoice) => {
          try {
            // Fetch customer account to determine payment type
            const customerRes = await fetch(`/api/customers/${invoice.customerId}/account`);
            const accountData = customerRes.ok ? await customerRes.json() : null;

            setSelectedInvoiceForPayment(invoice);
            setSelectedCustomerForPayment(
              accountData
                ? { id: invoice.customerId, name: invoice.customerName, ...accountData }
                : { id: invoice.customerId, name: invoice.customerName }
            );

            // Open appropriate payment modal based on customer type
            if (accountData?.customerType === 'CREDIT') {
              setShowCreditPost(true);
            } else {
              setShowCashPayment(true);
            }

            // Close job preview modal
            setShowJobCardPreview(false);
            setSelectedJobCardId(null);
          } catch (err) {
            console.error('Error fetching customer for payment:', err);
            // Still refresh the lists
            fetch('/api/invoices')
              .then(r => r.json())
              .then(data => setInvoices(data))
              .catch(e => console.error('Error refreshing invoices:', e));
            fetch('/api/jobs/ready-for-invoicing')
              .then(r => r.json())
              .then(data => setJobsReadyForInvoicing(data))
              .catch(e => console.error('Error refreshing jobs:', e));
          }
        }}
      />

      {/* Cash Payment Modal */}
      <CashPaymentModal
        isOpen={showCashPayment}
        invoice={selectedInvoiceForPayment}
        onSuccess={(payment) => {
          // Refresh invoice list and ready jobs
          fetch('/api/invoices')
            .then(r => r.json())
            .then(data => setInvoices(data))
            .catch(e => console.error('Error refreshing invoices:', e));
          fetch('/api/jobs/ready-for-invoicing')
            .then(r => r.json())
            .then(data => setJobsReadyForInvoicing(data))
            .catch(e => console.error('Error refreshing jobs:', e));
          setShowCashPayment(false);
          setSelectedInvoiceForPayment(null);
          setSelectedCustomerForPayment(null);
        }}
        onClose={() => {
          setShowCashPayment(false);
          setSelectedInvoiceForPayment(null);
          setSelectedCustomerForPayment(null);
        }}
      />

      {/* Credit Post Modal */}
      <CreditPostModal
        isOpen={showCreditPost}
        invoice={selectedInvoiceForPayment}
        customer={selectedCustomerForPayment}
        onSuccess={(result) => {
          // Refresh invoice list and ready jobs
          fetch('/api/invoices')
            .then(r => r.json())
            .then(data => setInvoices(data))
            .catch(e => console.error('Error refreshing invoices:', e));
          fetch('/api/jobs/ready-for-invoicing')
            .then(r => r.json())
            .then(data => setJobsReadyForInvoicing(data))
            .catch(e => console.error('Error refreshing jobs:', e));
          setShowCreditPost(false);
          setSelectedInvoiceForPayment(null);
          setSelectedCustomerForPayment(null);
        }}
        onSwitchToCash={() => {
          setShowCreditPost(false);
          setShowCashPayment(true);
        }}
        onClose={() => {
          setShowCreditPost(false);
          setSelectedInvoiceForPayment(null);
          setSelectedCustomerForPayment(null);
        }}
      />
    </div>
  );
}
