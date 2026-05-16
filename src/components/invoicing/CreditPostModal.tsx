'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface CreditPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: {
    id: number;
    invoiceNumber: string;
    customerName: string;
    total: number;
  } | null;
  customer: {
    id: number;
    name: string;
    creditLimit?: number;
    currentBalance?: number;
    paymentTermsDays?: number;
  } | null;
  onSuccess?: (result: any) => void;
  onSwitchToCash?: () => void;
}

export default function CreditPostModal({
  isOpen,
  onClose,
  invoice,
  customer,
  onSuccess,
  onSwitchToCash,
}: CreditPostModalProps) {
  const [creditData, setCreditData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any>(null);

  useEffect(() => {
    if (isOpen && customer) {
      fetchCreditData();
    }
  }, [isOpen, customer?.id]);

  const fetchCreditData = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/customers/${customer?.id}/account`);
      if (response.ok) {
        const data = await response.json();
        setCreditData(data);
      } else {
        // If no account exists yet, create default data
        setCreditData({
          creditLimit: customer?.creditLimit || 0,
          currentBalance: customer?.currentBalance || 0,
          paymentTermsDays: customer?.paymentTermsDays || 30,
        });
      }
    } catch (err) {
      console.error('Error fetching credit data:', err);
      setCreditData({
        creditLimit: customer?.creditLimit || 0,
        currentBalance: customer?.currentBalance || 0,
        paymentTermsDays: customer?.paymentTermsDays || 30,
      });
    } finally {
      setLoading(false);
    }
  };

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

  const handlePostToAccount = async () => {
    if (!invoice) return;

    try {
      setPosting(true);
      setError(null);

      const response = await fetch(`/api/invoices/${invoice.id}/post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customer?.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (response.status === 422) {
          setError(`Credit limit exceeded. Available: ${errorData.details.available}`);
        } else {
          throw new Error(errorData.error || 'Failed to post to account');
        }
        return;
      }

      const data = await response.json();
      setSuccessData(data);
      onSuccess?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setPosting(false);
    }
  };

  const handleClose = () => {
    setCreditData(null);
    setError(null);
    setSuccessData(null);
    onClose();
  };

  if (!isOpen || !invoice || !customer) return null;

  const invoiceTotal = Number(invoice.total);
  const creditLimit = creditData?.creditLimit ? Number(creditData.creditLimit) : (customer?.creditLimit || 0);
  const currentBalance = creditData?.currentBalance ? Number(creditData.currentBalance) : (customer?.currentBalance || 0);
  const available = Math.max(0, creditLimit - currentBalance);
  const newBalance = currentBalance + invoiceTotal;
  const paymentTermsDays = creditData?.paymentTermsDays || customer?.paymentTermsDays || 30;

  const isOverLimit = newBalance > creditLimit;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + paymentTermsDays);
  const dueDateStr = dueDate.toLocaleDateString('pt-PT', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  if (successData) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              Posted to Account
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
              <p className="text-green-900 font-semibold">✓ Invoice Posted Successfully</p>
              <p className="text-green-800 text-sm mt-2">
                Invoice {invoice.invoiceNumber} has been posted to {invoice.customerName}'s credit account.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Invoice Amount:</span>
                <span className="font-bold">{fmtAOA(invoiceTotal)}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="text-slate-600">Due Date:</span>
                <span className="font-semibold">{dueDateStr}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">New Account Balance:</span>
                <span className="font-bold text-lg">{fmtAOA(Number(successData.newBalance))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Credit Limit:</span>
                <span className="font-semibold">{fmtAOA(creditLimit)}</span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleClose} className="bg-blue-600 hover:bg-blue-700">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Post Invoice to Credit Account</DialogTitle>
          <DialogDescription>
            {invoice.customerName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <>
              {/* Credit Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs text-slate-600 mb-1">Credit Limit</p>
                  <p className="font-bold text-slate-900">{fmtAOA(creditLimit)}</p>
                </div>
                <div className="p-3 bg-red-50 rounded-lg border border-red-200">
                  <p className="text-xs text-slate-600 mb-1">Current Balance</p>
                  <p className="font-bold text-slate-900">{fmtAOA(currentBalance)}</p>
                </div>
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-xs text-slate-600 mb-1">Available</p>
                  <p className={`font-bold ${available > 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {fmtAOA(available)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-xs text-slate-600 mb-1">Invoice Amount</p>
                  <p className="font-bold text-slate-900">{fmtAOA(invoiceTotal)}</p>
                </div>
              </div>

              {/* Over Limit Warning */}
              {isOverLimit && (
                <div className="bg-red-50 border-2 border-red-300 p-4 rounded-lg">
                  <div className="flex gap-3">
                    <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-red-700">Credit Limit Exceeded</p>
                      <p className="text-sm text-red-600 mt-1">
                        This invoice would exceed the credit limit by{' '}
                        <span className="font-bold">{fmtAOA(newBalance - creditLimit)}</span>.
                      </p>
                      <p className="text-sm text-red-600 mt-2">
                        New balance would be {fmtAOA(newBalance)} (limit: {fmtAOA(creditLimit)})
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Within Limit Confirmation */}
              {!isOverLimit && (
                <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                  <p className="text-sm text-green-900">
                    <span className="font-semibold">New Balance:</span> {fmtAOA(newBalance)}
                  </p>
                  <p className="text-sm text-green-900 mt-1">
                    <span className="font-semibold">Due Date:</span> {dueDateStr} ({paymentTermsDays} days)
                  </p>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 p-3 rounded text-red-900 text-sm flex gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          {isOverLimit ? (
            <>
              <Button variant="outline" onClick={handleClose} disabled={posting}>
                Cancel
              </Button>
              <Button
                onClick={onSwitchToCash}
                className="bg-orange-600 hover:bg-orange-700"
              >
                Switch to Cash Payment
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={posting}>
                Cancel
              </Button>
              <Button
                onClick={handlePostToAccount}
                className="bg-green-600 hover:bg-green-700"
                disabled={posting || loading}
              >
                {posting ? 'Posting...' : 'Post to Account'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
