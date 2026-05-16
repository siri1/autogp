'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertCircle, CheckCircle2, ArrowLeft, ArrowRight, DollarSign, RefreshCw
} from 'lucide-react';

type InvoiceStep = 'LIST' | 'REVIEW' | 'PAYMENT_CASH' | 'PAYMENT_CREDIT' | 'COMPLETE';

interface PendingJob {
  id: string;
  jobNumber: string;
  customer: {
    id: string;
    name: string;
    customerType: 'CASH' | 'CREDIT';
    creditLimit: number;
    currentBalance: number;
    paymentTermsDays: number;
  };
  vehicle: {
    plate: string;
    make: string;
    model: string;
  };
  parts: Array<{
    description: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  labour: Array<{
    description: string;
    hours: number;
    rate: number;
    lineTotal: number;
  }>;
  subtotal: number;
  vatAmount: number;
  total: number;
}

interface CreatedInvoice {
  id: number;
  invoiceNumber: string;
  jobId: number;
  customerId: number;
  customerName: string;
  jobNumber: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  status: string;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-AO', {
    style: 'currency',
    currency: 'AOA'
  }).format(value);
};

export default function InvoicingWorkflow() {
  const [step, setStep] = useState<InvoiceStep>('LIST');
  const [pendingJobs, setPendingJobs] = useState<PendingJob[]>([]);
  const [selectedJob, setSelectedJob] = useState<PendingJob | null>(null);
  const [createdInvoice, setCreatedInvoice] = useState<CreatedInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountTendered, setAmountTendered] = useState('');
  const [reference, setReference] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);

  // Fetch pending jobs on mount
  useEffect(() => {
    fetchPendingJobs();
  }, []);

  const fetchPendingJobs = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/invoices/pending');
      const data = await res.json();
      setPendingJobs(data.jobs || []);
    } catch (err) {
      setError('Failed to load pending jobs');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectJob = (job: PendingJob) => {
    setSelectedJob(job);
    setStep('REVIEW');
  };

  const handleCreateInvoice = async () => {
    if (!selectedJob) return;

    try {
      setPaymentLoading(true);
      setError(null);
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: parseInt(selectedJob.id) })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to create invoice');
      }

      const invoice = await res.json();
      setCreatedInvoice(invoice);

      // Advance to appropriate payment step
      if (selectedJob.customer.customerType === 'CREDIT') {
        setStep('PAYMENT_CREDIT');
      } else {
        setStep('PAYMENT_CASH');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handlePayCash = async () => {
    if (!createdInvoice) return;

    const tendered = parseFloat(amountTendered);
    const invoiceTotal = parseFloat(createdInvoice.total);

    if (tendered < invoiceTotal) {
      setError('Amount tendered must be at least the invoice total');
      return;
    }

    try {
      setPaymentLoading(true);
      setError(null);
      const res = await fetch(`/api/invoices/${createdInvoice.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: invoiceTotal,
          method: paymentMethod,
          reference: reference || null,
          paymentDate: new Date().toISOString()
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Payment failed');
      }

      setStep('COMPLETE');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handlePostCredit = async () => {
    if (!createdInvoice) return;

    try {
      setPaymentLoading(true);
      setError(null);
      const res = await fetch(`/api/invoices/${createdInvoice.id}/post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      if (!res.ok) {
        const data = await res.json();
        if (res.status === 422) {
          setError(`Credit limit exceeded. Available: ${formatCurrency(parseFloat(data.details?.available || '0'))}`);
          return;
        }
        throw new Error(data.error || 'Credit posting failed');
      }

      setStep('COMPLETE');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleReset = () => {
    setStep('LIST');
    setSelectedJob(null);
    setCreatedInvoice(null);
    setPaymentMethod('CASH');
    setAmountTendered('');
    setReference('');
    setError(null);
    fetchPendingJobs();
  };

  // ===== LIST VIEW =====
  if (step === 'LIST') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-4xl font-bold text-slate-900">Invoicing</h1>
          <Button onClick={fetchPendingJobs} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {loading ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-slate-500">Loading pending jobs...</p>
            </CardContent>
          </Card>
        ) : pendingJobs.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-slate-500 text-center py-8">No jobs ready for invoicing</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Job No.</th>
                      <th className="px-4 py-3 text-left font-semibold">Customer</th>
                      <th className="px-4 py-3 text-left font-semibold">Vehicle</th>
                      <th className="px-4 py-3 text-right font-semibold">Labour</th>
                      <th className="px-4 py-3 text-right font-semibold">Parts</th>
                      <th className="px-4 py-3 text-right font-semibold">Total</th>
                      <th className="px-4 py-3 text-center font-semibold">Type</th>
                      <th className="px-4 py-3 text-center font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pendingJobs.map((job) => {
                      const labourTotal = job.labour.reduce((sum, l) => sum + l.lineTotal, 0);
                      const partsTotal = job.parts.reduce((sum, p) => sum + p.lineTotal, 0);

                      return (
                        <tr key={job.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-bold text-blue-700">{job.jobNumber}</td>
                          <td className="px-4 py-3">{job.customer.name}</td>
                          <td className="px-4 py-3 text-sm">
                            <p className="font-semibold">{job.vehicle.make} {job.vehicle.model}</p>
                            <p className="text-slate-500">{job.vehicle.plate}</p>
                          </td>
                          <td className="px-4 py-3 text-right">{formatCurrency(labourTotal)}</td>
                          <td className="px-4 py-3 text-right">{formatCurrency(partsTotal)}</td>
                          <td className="px-4 py-3 text-right font-bold">{formatCurrency(job.total)}</td>
                          <td className="px-4 py-3 text-center">
                            <Badge className={job.customer.customerType === 'CASH' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}>
                              {job.customer.customerType}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button
                              size="sm"
                              onClick={() => handleSelectJob(job)}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              Review & Invoice
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // ===== REVIEW VIEW =====
  if (step === 'REVIEW' && selectedJob) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-bold text-slate-900">{selectedJob.jobNumber}</h1>
          <span className="text-slate-600">• {selectedJob.customer.name}</span>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Vehicle Info */}
        <Card>
          <CardHeader>
            <CardTitle>Vehicle</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-semibold">{selectedJob.vehicle.make} {selectedJob.vehicle.model}</p>
            <p className="text-slate-600">Plate: {selectedJob.vehicle.plate}</p>
          </CardContent>
        </Card>

        {/* Parts */}
        {selectedJob.parts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Parts</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-2 text-left">Description</th>
                      <th className="px-4 py-2 text-right">Qty</th>
                      <th className="px-4 py-2 text-right">Unit Price</th>
                      <th className="px-4 py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {selectedJob.parts.map((part, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2">{part.description}</td>
                        <td className="px-4 py-2 text-right">{part.qty}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(part.unitPrice)}</td>
                        <td className="px-4 py-2 text-right font-semibold">{formatCurrency(part.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Labour */}
        {selectedJob.labour.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Labour</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-2 text-left">Description</th>
                      <th className="px-4 py-2 text-right">Hours</th>
                      <th className="px-4 py-2 text-right">Rate</th>
                      <th className="px-4 py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {selectedJob.labour.map((labour, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2">{labour.description}</td>
                        <td className="px-4 py-2 text-right">{labour.hours}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(labour.rate)}</td>
                        <td className="px-4 py-2 text-right font-semibold">{formatCurrency(labour.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Totals */}
        <Card className="bg-slate-50">
          <CardContent className="pt-6">
            <div className="space-y-2 text-right">
              <div className="flex justify-end gap-4">
                <span className="text-slate-600">Subtotal:</span>
                <span className="font-semibold">{formatCurrency(selectedJob.subtotal)}</span>
              </div>
              <div className="flex justify-end gap-4">
                <span className="text-slate-600">VAT (14%):</span>
                <span className="font-semibold">{formatCurrency(selectedJob.vatAmount)}</span>
              </div>
              <div className="flex justify-end gap-4 text-lg font-bold border-t pt-2">
                <span>TOTAL:</span>
                <span className="text-green-700">{formatCurrency(selectedJob.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setStep('LIST')}
            disabled={paymentLoading}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to List
          </Button>
          <Button
            onClick={handleCreateInvoice}
            disabled={paymentLoading}
            className="bg-green-600 hover:bg-green-700 text-white ml-auto"
          >
            {paymentLoading ? 'Creating...' : 'Issue Invoice'}
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  // ===== PAYMENT_CASH VIEW =====
  if (step === 'PAYMENT_CASH' && createdInvoice && selectedJob) {
    const invoiceTotal = parseFloat(createdInvoice.total);
    const tendered = parseFloat(amountTendered) || 0;
    const change = Math.max(0, tendered - invoiceTotal);
    const canConfirm = tendered >= invoiceTotal;

    return (
      <div className="space-y-6 max-w-2xl">
        <h1 className="text-3xl font-bold text-slate-900">Confirm Cash Payment</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700">{error}</p>
          </div>
        )}

        <Card className="bg-slate-50">
          <CardContent className="pt-6 space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice:</span>
              <span className="font-mono font-bold">{createdInvoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Customer:</span>
              <span className="font-semibold">{selectedJob.customer.name}</span>
            </div>
            <div className="flex justify-between border-t pt-3">
              <span className="text-slate-600 font-semibold">Amount Due:</span>
              <span className="font-bold text-lg">{formatCurrency(invoiceTotal)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Payment Method */}
        <div>
          <label className="block text-sm font-medium mb-2">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CARD">Card</option>
          </select>
        </div>

        {/* Amount Tendered (for cash only) */}
        {paymentMethod === 'CASH' && (
          <div>
            <label className="block text-sm font-medium mb-2">Amount Tendered</label>
            <div className="flex items-center gap-2">
              <span className="text-slate-600">AOA</span>
              <input
                type="number"
                value={amountTendered}
                onChange={(e) => setAmountTendered(e.target.value)}
                placeholder="0.00"
                step="0.01"
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            {amountTendered && (
              <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded">
                <div className="text-sm text-blue-900">
                  <div className="flex justify-between mb-1">
                    <span>Change:</span>
                    <span className="font-bold text-green-700">{formatCurrency(change)}</span>
                  </div>
                </div>
              </div>
            )}
            {tendered < invoiceTotal && amountTendered && (
              <p className="text-xs text-red-600 mt-2">Amount is less than invoice total</p>
            )}
          </div>
        )}

        {/* Reference (for non-cash) */}
        {paymentMethod !== 'CASH' && (
          <div>
            <label className="block text-sm font-medium mb-2">Reference Number</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={paymentMethod === 'BANK_TRANSFER' ? 'Transfer reference' : 'Card reference'}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setStep('REVIEW');
              setPaymentMethod('CASH');
              setAmountTendered('');
              setReference('');
            }}
            disabled={paymentLoading}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Button
            onClick={handlePayCash}
            disabled={!canConfirm || paymentLoading}
            className="bg-green-600 hover:bg-green-700 text-white ml-auto"
          >
            {paymentLoading ? 'Processing...' : `Confirm Payment ${formatCurrency(invoiceTotal)}`}
          </Button>
        </div>
      </div>
    );
  }

  // ===== PAYMENT_CREDIT VIEW =====
  if (step === 'PAYMENT_CREDIT' && createdInvoice && selectedJob) {
    const invoiceTotal = parseFloat(createdInvoice.total);
    const creditLimit = selectedJob.customer.creditLimit;
    const currentBalance = selectedJob.customer.currentBalance;
    const available = creditLimit - currentBalance;
    const newBalance = currentBalance + invoiceTotal;
    const willExceed = newBalance > creditLimit;

    return (
      <div className="space-y-6 max-w-2xl">
        <h1 className="text-3xl font-bold text-slate-900">Post to Credit Account</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700">{error}</p>
          </div>
        )}

        <Card className="bg-slate-50">
          <CardContent className="pt-6 space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice:</span>
              <span className="font-mono font-bold">{createdInvoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between border-b pb-3">
              <span className="text-slate-600">Customer:</span>
              <span className="font-semibold">{selectedJob.customer.name}</span>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Credit Limit:</span>
                <span className="font-semibold">{formatCurrency(creditLimit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Current Balance:</span>
                <span className="font-semibold">{formatCurrency(currentBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Available Credit:</span>
                <span className={`font-semibold ${available > 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {formatCurrency(Math.max(0, available))}
                </span>
              </div>
              <div className="border-t pt-2 flex justify-between">
                <span className="text-slate-600">This Invoice:</span>
                <span className="font-semibold">{formatCurrency(invoiceTotal)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-bold text-lg">
                <span>New Balance:</span>
                <span className={willExceed ? 'text-red-700' : 'text-green-700'}>
                  {formatCurrency(newBalance)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {willExceed && (
          <div className="bg-red-50 border-2 border-red-300 p-4 rounded-lg">
            <div className="flex gap-2">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-red-700">Credit Limit Exceeded</p>
                <p className="text-sm text-red-600 mt-1">
                  This invoice would exceed the credit limit by {formatCurrency(newBalance - creditLimit)}.
                </p>
              </div>
            </div>
          </div>
        )}

        {!willExceed && (
          <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
            <p className="text-sm text-green-900 font-semibold">✓ Within credit limit</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setStep('REVIEW')}
            disabled={paymentLoading}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Button
            onClick={handlePostCredit}
            disabled={willExceed || paymentLoading}
            className={`ml-auto ${willExceed ? 'opacity-50 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'} text-white`}
          >
            {paymentLoading ? 'Posting...' : 'Post to Account'}
          </Button>
        </div>
      </div>
    );
  }

  // ===== COMPLETE VIEW =====
  if (step === 'COMPLETE' && createdInvoice && selectedJob) {
    const isCredit = selectedJob.customer.customerType === 'CREDIT';

    return (
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
          <h1 className="text-3xl font-bold text-slate-900">Payment Successful</h1>
        </div>

        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-6">
            <p className="text-green-900 font-semibold">
              {isCredit ? '✓ Invoice posted to credit account' : '✓ Payment recorded successfully'}
            </p>
            <p className="text-green-800 text-sm mt-2">
              Invoice {createdInvoice.invoiceNumber} for {selectedJob.customer.name}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice Number:</span>
              <span className="font-mono font-bold">{createdInvoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Customer:</span>
              <span className="font-semibold">{selectedJob.customer.name}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-slate-600">Total:</span>
              <span className="font-bold text-lg">{formatCurrency(parseFloat(createdInvoice.total))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Status:</span>
              <Badge className={isCredit ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}>
                {isCredit ? 'POSTED_TO_ACCOUNT' : 'PAID'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Button
          onClick={handleReset}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
        >
          Invoice Another Job
        </Button>
      </div>
    );
  }

  return null;
}
