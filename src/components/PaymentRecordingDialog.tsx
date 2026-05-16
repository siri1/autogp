'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle, Download } from 'lucide-react';

interface PaymentRecordingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: {
    id: number;
    invoiceNumber: string;
    customerName: string;
    total: number;
    status: string;
    customerId?: number;
  } | null;
  onPaymentRecorded?: (payment: any) => void;
}

export default function PaymentRecordingDialog({
  isOpen,
  onClose,
  invoice,
  onPaymentRecorded,
}: PaymentRecordingDialogProps) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any>(null);

  const fmtAOA = (value: number) => {
    try {
      return `AOA ${value.toLocaleString('pt-AO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    } catch {
      return `AOA ${value.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
  };

  const handleSubmit = async () => {
    if (!invoice || !amount) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/invoices/${invoice.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(amount),
          method,
          reference: reference || null,
          notes: notes || null,
          paymentDate
        })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to record payment');
      }

      const data = await response.json();
      setSuccessData(data);
      onPaymentRecorded?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReceipt = () => {
    if (!successData?.receiptNumber) return;
    alert('Receipt download: ' + successData.receiptNumber);
  };

  const handleClose = () => {
    setAmount('');
    setMethod('cash');
    setReference('');
    setNotes('');
    setError(null);
    setSuccessData(null);
    onClose();
  };

  if (!isOpen || !invoice) return null;

  const outstandingBalance = invoice.total - (parseFloat(amount) || 0);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Invoice {invoice.invoiceNumber}
          </DialogDescription>
        </DialogHeader>

        {!successData ? (
          <div className="space-y-4">
            {/* Invoice Summary */}
            <div className="bg-slate-50 p-4 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Invoice:</span>
                <span className="font-mono font-bold">{invoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Customer:</span>
                <span className="font-semibold">{invoice.customerName}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="text-slate-600">Invoice Total:</span>
                <span className="font-bold">{fmtAOA(invoice.total)}</span>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 p-3 rounded text-red-900 text-sm flex gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Payment Details */}
            <div>
              <label className="block text-sm font-medium mb-2">Payment Date</label>
              <input
                type="date"
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Amount Received *</label>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">AOA</span>
                <input
                  type="number"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            {amount && (
              <div className="bg-blue-50 p-3 rounded text-sm border border-blue-200">
                <p className="text-blue-900">
                  Outstanding Balance After Payment:{' '}
                  <span className="font-bold">
                    {fmtAOA(Math.max(0, outstandingBalance))}
                  </span>
                </p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-2">Payment Method *</label>
              <select
                value={method}
                onChange={e => setMethod(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bank-transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
                <option value="mobile-money">Mobile Money</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Reference Number</label>
              <input
                type="text"
                value={reference}
                onChange={e => setReference(e.target.value)}
                placeholder="e.g., CHK-12345, Transfer Ref, Phone Number"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Notes (Optional)</label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Add any notes about this payment"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                rows={2}
              />
            </div>
          </div>
        ) : (
          /* Success State */
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
              <p className="text-green-900 font-semibold">✓ Payment Recorded Successfully</p>
              <p className="text-green-800 text-sm mt-1">
                Receipt: <span className="font-mono">{successData.receiptNumber}</span>
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Amount Received:</span>
                <span className="font-bold">{fmtAOA(parseFloat(amount))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Payment Method:</span>
                <span className="capitalize">{method}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="text-slate-600">Invoice Status:</span>
                <span className="font-bold capitalize text-green-700">
                  {successData.invoiceStatus}
                </span>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          {!successData ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                className="bg-green-600 hover:bg-green-700 text-white"
                disabled={loading || !amount || !method}
              >
                {loading ? 'Recording...' : 'Record Payment'}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={handleDownloadReceipt}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Download Receipt
              </Button>
              <Button onClick={handleClose} className="bg-blue-600 hover:bg-blue-700">
                Done
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
