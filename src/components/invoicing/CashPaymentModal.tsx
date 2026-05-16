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
import { AlertCircle, DollarSign } from 'lucide-react';
import ReceiptView from './ReceiptView';

interface CashPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: {
    id: number;
    invoiceNumber: string;
    customerName: string;
    jobNumber: string;
    total: number;
    vehicleReg?: string;
  } | null;
  onSuccess?: (payment: any) => void;
}

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank-transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'mobile-money', label: 'Mobile Money' },
];

export default function CashPaymentModal({
  isOpen,
  onClose,
  invoice,
  onSuccess,
}: CashPaymentModalProps) {
  const [method, setMethod] = useState('cash');
  const [amountTendered, setAmountTendered] = useState('');
  const [reference, setReference] = useState('');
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

  if (!isOpen || !invoice) return null;

  const invoiceTotal = Number(invoice.total);
  const tendered = parseFloat(amountTendered) || 0;
  const change = Math.max(0, tendered - invoiceTotal);
  const canConfirm = tendered >= invoiceTotal && !loading;

  const handlePayment = async () => {
    if (!canConfirm) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/invoices/${invoice.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: invoiceTotal,
          method,
          reference: reference || null,
          paymentDate: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to process payment');
      }

      const data = await response.json();
      setSuccessData({
        ...data,
        amountTendered,
        change: change.toFixed(2),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setMethod('cash');
    setAmountTendered('');
    setReference('');
    setError(null);
    setSuccessData(null);
    onClose();
  };

  if (successData) {
    return (
      <ReceiptView
        invoice={invoice}
        payment={successData}
        method={method}
        amountTendered={tendered}
        change={change}
        onClose={handleClose}
        onSuccess={() => {
          onSuccess?.(successData);
          handleClose();
        }}
      />
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm Payment</DialogTitle>
          <DialogDescription>
            Invoice {invoice.invoiceNumber}
          </DialogDescription>
        </DialogHeader>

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
              <span className="text-slate-600">Amount Due:</span>
              <span className="font-bold text-lg">{fmtAOA(invoiceTotal)}</span>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 p-3 rounded text-red-900 text-sm flex gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Payment Method */}
          <div>
            <label className="block text-sm font-medium mb-2">Payment Method *</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Amount Tendered (for cash only) */}
          {method === 'cash' && (
            <div>
              <label className="block text-sm font-medium mb-2">Amount Tendered *</label>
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
                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded">
                  <div className="text-sm text-blue-900">
                    <div className="flex justify-between mb-1">
                      <span>Amount Due:</span>
                      <span className="font-bold">{fmtAOA(invoiceTotal)}</span>
                    </div>
                    <div className="flex justify-between text-green-700 font-bold">
                      <span>Change:</span>
                      <span>{fmtAOA(change)}</span>
                    </div>
                  </div>
                </div>
              )}
              {tendered < invoiceTotal && amountTendered && (
                <p className="text-xs text-red-600 mt-2">
                  Amount tendered is less than amount due
                </p>
              )}
            </div>
          )}

          {/* Reference (for transfers) */}
          {(method === 'bank-transfer' || method === 'cheque' || method === 'mobile-money') && (
            <div>
              <label className="block text-sm font-medium mb-2">Reference Number {method !== 'mobile-money' ? '*' : ''}</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={
                  method === 'bank-transfer'
                    ? 'Transfer reference'
                    : method === 'cheque'
                    ? 'Cheque number'
                    : 'Mobile money reference'
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handlePayment}
            className="bg-green-600 hover:bg-green-700 text-white"
            disabled={!canConfirm}
          >
            {loading ? 'Processing...' : `Confirm Payment ${fmtAOA(invoiceTotal)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
