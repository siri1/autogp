'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  DollarSign, AlertCircle, CheckCircle2, Clock, Download, Search, ChevronLeft,
  ChevronRight, ArrowUpDown, FileText, Send,
} from 'lucide-react';
import { quickExcelExport } from '@/lib/advanced-excel-export';

type InvoiceStatus = 'PENDING_PAYMENT' | 'PARTIAL_PAYMENT' | 'PAID' | 'POSTED_TO_ACCOUNT' | 'CANCELLED';
type StatusFilter = 'all' | 'pending' | 'overdue' | 'paid';
type SortField = 'invoiceNumber' | 'customerName' | 'amount' | 'issuedAt' | 'dueDate' | 'status';
type SortDirection = 'asc' | 'desc';

interface InvoiceRecord {
  id: number;
  invoiceNumber: string;
  jobNumber: string;
  customerId: number;
  customerName: string;
  vehicleReg: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  issuedAt: string | Date;
  dueDate: string | Date | null;
  status: InvoiceStatus;
  paymentMethod?: string;
  paymentDate?: string | Date;
  paymentNotes?: string;
  notes?: string;
}

const PAYMENT_METHODS = [
  { id: 'bank_transfer', label: 'Transferência bancária', icon: '🏦' },
  { id: 'card_tpa', label: 'Cartão / TPA', icon: '💳' },
  { id: 'cash', label: 'Numerário', icon: '💵' },
  { id: 'multicaixa', label: 'Multicaixa Express', icon: '🏧' },
];

const PAGE_SIZE = 20;

export default function InvoicingWorkflow() {
  // State
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Sorting & pagination
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [currentPage, setCurrentPage] = useState(1);

  // Payment modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [totalPaidAmount, setTotalPaidAmount] = useState(0);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch invoices on mount and when visible
  useEffect(() => {
    fetchInvoices();

    // Optional: refetch every 10 seconds to catch new invoices from job completions
    const interval = setInterval(() => {
      if (!showPaymentModal) {
        // Only auto-refresh if payment modal is not open
        fetchInvoices();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [showPaymentModal]);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/invoices');
      const data = await res.json();
      setInvoices(data || []);
    } catch (err) {
      setError('Failed to load invoices');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Computed: is invoice overdue?
  const isOverdue = (invoice: InvoiceRecord): boolean => {
    if (invoice.status === 'PAID' || !invoice.dueDate) return false;
    return new Date(invoice.dueDate) < new Date();
  };

  // Computed: display status
  const getDisplayStatus = (invoice: InvoiceRecord): string => {
    if (invoice.status === 'PAID') return 'PAID';
    if (invoice.status === 'PARTIAL_PAYMENT') return 'PARTIAL';
    if (isOverdue(invoice)) return 'OVERDUE';
    return 'PENDING';
  };

  // Filter invoices
  const filtered = useMemo(() => {
    return invoices.filter(inv => {
      // Status filter
      if (statusFilter !== 'all') {
        const displayStatus = getDisplayStatus(inv);
        if (statusFilter === 'pending' && displayStatus !== 'PENDING') return false;
        if (statusFilter === 'overdue' && displayStatus !== 'OVERDUE') return false;
        if (statusFilter === 'paid' && displayStatus !== 'PAID') return false;
      }

      // Search filter
      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        return (
          inv.customerName.toLowerCase().includes(query) ||
          inv.vehicleReg.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [invoices, statusFilter, debouncedSearch]);

  // Sort and paginate
  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let aVal: any, bVal: any;

      switch (sortField) {
        case 'invoiceNumber':
          aVal = a.invoiceNumber;
          bVal = b.invoiceNumber;
          break;
        case 'customerName':
          aVal = a.customerName.toLowerCase();
          bVal = b.customerName.toLowerCase();
          break;
        case 'amount':
          aVal = a.total;
          bVal = b.total;
          break;
        case 'issuedAt':
          aVal = new Date(a.issuedAt).getTime();
          bVal = new Date(b.issuedAt).getTime();
          break;
        case 'dueDate':
          aVal = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
          bVal = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
          break;
        case 'status':
          aVal = getDisplayStatus(a);
          bVal = getDisplayStatus(b);
          break;
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return copy;
  }, [filtered, sortField, sortDirection]);

  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));

  // Metrics
  const metrics = useMemo(() => {
    const total = invoices.length;
    const pending = invoices.filter(
      inv => (inv.status === 'PENDING_PAYMENT' || inv.status === 'PARTIAL_PAYMENT') && !isOverdue(inv)
    ).length;
    const overdue = invoices.filter(
      inv => (inv.status === 'PENDING_PAYMENT' || inv.status === 'PARTIAL_PAYMENT') && isOverdue(inv)
    ).length;
    const paid = invoices.filter(inv => inv.status === 'PAID').length;

    return { total, pending, overdue, paid };
  }, [invoices]);

  // Handle sort
  const handleSort = (field: SortField) => {
    if (field === sortField) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Fetch payment history
  const fetchPaymentHistory = useCallback(async (invoiceId: number) => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/payments`);
      const data = await res.json();
      setPaymentHistory(data || []);
      const total = data.reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      setTotalPaidAmount(total);
    } catch (err) {
      console.error('Failed to fetch payment history:', err);
      setPaymentHistory([]);
      setTotalPaidAmount(0);
    }
  }, []);

  // Handle payment
  const handlePayment = async () => {
    if (!selectedInvoice || !selectedPaymentMethod || !paymentAmount) return;

    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      setError('Valor a pagar deve ser maior que 0');
      return;
    }

    const outstandingBalance = Number(selectedInvoice.total) - totalPaidAmount;
    if (amount > outstandingBalance) {
      setError(`Valor a pagar não pode exceder o saldo em aberto (${formatCurrency(outstandingBalance)})`);
      return;
    }

    try {
      setPaymentLoading(true);
      const res = await fetch(`/api/invoices/${selectedInvoice.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount,
          method: selectedPaymentMethod,
          paymentDate: new Date(paymentDate).toISOString(),
          notes: paymentNotes || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to record payment');
      }

      const result = await res.json();

      // Update local state with new status
      setInvoices(prev =>
        prev.map(inv =>
          inv.id === selectedInvoice.id
            ? {
                ...inv,
                status: result.newStatus as InvoiceStatus,
                paymentMethod: selectedPaymentMethod,
                paymentDate,
                paymentNotes: paymentNotes || undefined,
              }
            : inv
        )
      );

      // Refresh payment history
      await fetchPaymentHistory(selectedInvoice.id);
      setPaymentAmount('');
      setPaymentNotes('');

      // Close modal if fully paid
      if (result.newStatus === 'PAID') {
        setShowPaymentModal(false);
        setSelectedInvoice(null);
        setSelectedPaymentMethod(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setPaymentLoading(false);
    }
  };

  // Handle Excel export
  const handleExportExcel = () => {
    const headers = [
      'Invoice #',
      'Customer',
      'Plate',
      'Amount (AOA)',
      'Issue Date',
      'Due Date',
      'Status',
      'Payment Method',
    ];

    const rows = sorted.map(inv => [
      inv.invoiceNumber,
      inv.customerName,
      inv.vehicleReg,
      inv.total,
      new Date(inv.issuedAt).toLocaleDateString('pt-AO'),
      inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('pt-AO') : '—',
      getDisplayStatus(inv),
      inv.paymentMethod ? PAYMENT_METHODS.find(m => m.id === inv.paymentMethod)?.label || inv.paymentMethod : '—',
    ]);

    quickExcelExport(
      'Invoicing Report',
      headers,
      rows,
      `invoices-${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  // Handle PDF download
  const handleDownloadPDF = async (invoice: InvoiceRecord) => {
    try {
      const response = await fetch(`/api/invoices/${invoice.id}/pdf?download=true`);
      if (!response.ok) throw new Error('Failed to download PDF');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download PDF');
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-AO', {
      style: 'currency',
      currency: 'AOA',
    }).format(value);
  };

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString('pt-AO');
  };

  const getStatusBadgeColor = (invoice: InvoiceRecord) => {
    const status = getDisplayStatus(invoice);
    if (status === 'PENDING') return 'bg-amber-100 text-amber-700';
    if (status === 'PARTIAL') return 'bg-blue-100 text-blue-700';
    if (status === 'OVERDUE') return 'bg-red-100 text-red-700';
    return 'bg-green-100 text-green-700';
  };

  const getStatusLabel = (status: string) => {
    if (status === 'PENDING') return 'Pendente';
    if (status === 'PARTIAL') return 'Parcialmente Pago';
    if (status === 'OVERDUE') return 'Em Atraso';
    return 'Pago';
  };

  // Render
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 flex items-center gap-3">
            <DollarSign className="h-8 w-8 text-green-600" />
            Facturas
          </h1>
          <p className="text-slate-600 mt-1">Gerir pagamentos, acompanhar invoices, monitorar saldos pendentes</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setLoading(true);
              fetchInvoices();
            }}
            disabled={loading}
            variant="outline"
            className="gap-2"
          >
            ↻ Actualizar
          </Button>
          <Button
            onClick={handleExportExcel}
            disabled={sorted.length === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
          >
            <Download className="h-4 w-4" />
            Exportar para Excel
          </Button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6 flex items-center gap-3 text-red-700">
            <AlertCircle className="h-5 w-5" />
            {error}
          </CardContent>
        </Card>
      )}

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">Total Facturas</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{metrics.total}</p>
              </div>
              <DollarSign className="h-8 w-8 text-blue-600 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">Pendente</p>
                <p className="text-3xl font-bold text-amber-600 mt-1">{metrics.pending}</p>
              </div>
              <Clock className="h-8 w-8 text-amber-600 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">Em Atraso</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{metrics.overdue}</p>
              </div>
              <AlertCircle className="h-8 w-8 text-red-600 opacity-20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600">Pago</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{metrics.paid}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-green-600 opacity-20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            {/* Status Filters */}
            <div className="flex gap-2 flex-wrap">
              {(['all', 'pending', 'overdue', 'paid'] as StatusFilter[]).map(status => (
                <Button
                  key={status}
                  variant={statusFilter === status ? 'default' : 'outline'}
                  className={
                    statusFilter === status
                      ? status === 'pending'
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : status === 'overdue'
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : status === 'paid'
                        ? 'bg-green-600 hover:bg-green-700 text-white'
                        : ''
                      : ''
                  }
                  onClick={() => {
                    setStatusFilter(status);
                    setCurrentPage(1);
                  }}
                >
                  {status === 'all' && 'Todos'}
                  {status === 'pending' && 'Pendente'}
                  {status === 'overdue' && 'Em Atraso'}
                  {status === 'paid' && 'Pago'}
                </Button>
              ))}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Pesquisar cliente ou matrícula…"
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {loading ? (
        <Card>
          <CardContent className="pt-6 text-center text-slate-500">
            Carregando facturas...
          </CardContent>
        </Card>
      ) : sorted.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-slate-500">
            {statusFilter === 'pending' && 'Sem facturas pendentes.'}
            {statusFilter === 'overdue' && 'Sem facturas em atraso.'}
            {statusFilter === 'paid' && 'Sem facturas pagas.'}
            {statusFilter === 'all' && 'Sem facturas.'}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Invoice Table */}
          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('invoiceNumber')}>
                    <div className="flex items-center gap-1">
                      Factura #
                      {sortField === 'invoiceNumber' && (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('customerName')}>
                    <div className="flex items-center gap-1">
                      Cliente
                      {sortField === 'customerName' && (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Matrícula</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-700 cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('amount')}>
                    <div className="flex items-center justify-end gap-1">
                      Montante
                      {sortField === 'amount' && (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('issuedAt')}>
                    <div className="flex items-center gap-1">
                      Data de Emissão
                      {sortField === 'issuedAt' && (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('dueDate')}>
                    <div className="flex items-center gap-1">
                      Data de Vencimento
                      {sortField === 'dueDate' && (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Método de Pagamento</th>
                  <th className="px-4 py-3 text-center font-medium text-slate-700">Ações</th>
                </tr>
              </thead>
              <tbody>
                {paged.map(invoice => (
                  <tr key={invoice.id} className="border-b hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-sm font-semibold text-slate-900">
                      {invoice.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{invoice.customerName}</td>
                    <td className="px-4 py-3 font-mono text-sm text-slate-600">{invoice.vehicleReg}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(invoice.total)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatDate(invoice.issuedAt)}</td>
                    <td className={`px-4 py-3 ${
                      isOverdue(invoice) && getDisplayStatus(invoice) !== 'PAID' ? 'text-red-600 font-semibold' : 'text-slate-700'
                    }`}>
                      {invoice.dueDate ? formatDate(invoice.dueDate) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={getStatusBadgeColor(invoice)}>
                        {getStatusLabel(getDisplayStatus(invoice))}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {invoice.paymentMethod ? (
                        <Badge variant="outline">
                          {PAYMENT_METHODS.find(m => m.id === invoice.paymentMethod)?.label || invoice.paymentMethod}
                        </Badge>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        {getDisplayStatus(invoice) === 'PAID' ? (
                          <span className="text-xs text-slate-500">
                            {invoice.paymentDate && formatDate(invoice.paymentDate)}
                          </span>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedInvoice(invoice);
                                setSelectedPaymentMethod(null);
                                setPaymentDate(new Date().toISOString().split('T')[0]);
                                setPaymentNotes('');
                                setPaymentAmount('');
                                setShowPaymentModal(true);
                                fetchPaymentHistory(invoice.id);
                              }}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              Pagar
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDownloadPDF(invoice)}
                          title="Download PDF"
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">
                Página {currentPage} de {totalPages} ({sorted.length} resultados)
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Payment Modal */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Registar pagamento — {selectedInvoice?.invoiceNumber}
            </DialogTitle>
          </DialogHeader>

          {selectedInvoice && (
            <div className="space-y-6">
              {/* Invoice Summary */}
              <div className="bg-slate-50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Montante:</span>
                  <span className="font-bold">{formatCurrency(selectedInvoice.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Cliente:</span>
                  <span className="font-semibold">{selectedInvoice.customerName}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-slate-600">Matrícula:</span>
                  <span className="font-mono">{selectedInvoice.vehicleReg}</span>
                </div>
              </div>

              {/* Balance Indicators */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                  <p className="text-blue-700 font-medium">Total</p>
                  <p className="font-bold text-blue-900">{formatCurrency(selectedInvoice.total)}</p>
                </div>
                <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                  <p className="text-amber-700 font-medium">Já Pago</p>
                  <p className="font-bold text-amber-900">{formatCurrency(totalPaidAmount)}</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg border border-red-100">
                  <p className="text-red-700 font-medium">Saldo em Aberto</p>
                  <p className="font-bold text-red-900">{formatCurrency(Math.max(0, selectedInvoice.total - totalPaidAmount))}</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                  <p className="text-green-700 font-medium">Após Pagamento</p>
                  <p className="font-bold text-green-900">
                    {formatCurrency(Math.max(0, selectedInvoice.total - totalPaidAmount - (parseFloat(paymentAmount) || 0)))}
                  </p>
                </div>
              </div>

              {/* Valor a Pagar */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Valor a Pagar *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={Math.max(0, selectedInvoice.total - totalPaidAmount)}
                  placeholder="0.00"
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                />
                <p className="text-xs text-slate-500">
                  Máximo: {formatCurrency(Math.max(0, selectedInvoice.total - totalPaidAmount))}
                </p>
              </div>

              {/* Payment Method Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Método de Pagamento *</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map(method => (
                    <button
                      key={method.id}
                      onClick={() => setSelectedPaymentMethod(method.id)}
                      className={`p-3 rounded-lg border-2 transition-all text-sm font-medium ${
                        selectedPaymentMethod === method.id
                          ? 'border-blue-600 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-lg mb-1">{method.icon}</div>
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Date */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Data de Pagamento *</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>

              {/* Payment Notes */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Notas (opcional)</label>
                <input
                  type="text"
                  placeholder="Nº de cheque, referência de transferência, etc."
                  value={paymentNotes}
                  onChange={e => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>

              {/* Payment History */}
              {paymentHistory.length > 0 && (
                <div className="space-y-3">
                  <label className="text-sm font-medium text-slate-700">Histórico de Pagamentos</label>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="px-3 py-2 text-left">Data</th>
                          <th className="px-3 py-2 text-left">Método</th>
                          <th className="px-3 py-2 text-right">Valor</th>
                          <th className="px-3 py-2 text-left">Recibo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentHistory.map((payment, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="px-3 py-2">{formatDate(payment.paymentDate)}</td>
                            <td className="px-3 py-2 capitalize">{payment.method}</td>
                            <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(payment.amount))}</td>
                            <td className="px-3 py-2 font-mono text-slate-500">{payment.receiptNumber}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPaymentModal(false)}
              disabled={paymentLoading}
            >
              Cancelar
            </Button>
            <Button
              onClick={handlePayment}
              disabled={!selectedPaymentMethod || !paymentAmount || parseFloat(paymentAmount) <= 0 || paymentLoading}
              className="bg-green-600 hover:bg-green-700 text-white gap-2"
            >
              {paymentLoading ? (
                <>Processando...</>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Confirmar Pagamento
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
