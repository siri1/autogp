'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, Download } from 'lucide-react';

interface ReceiptViewProps {
  invoice: {
    id: number;
    invoiceNumber: string;
    customerName: string;
    jobNumber: string;
    total: number;
    vehicleReg?: string;
  };
  payment: any;
  method: string;
  amountTendered?: number;
  change?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function ReceiptView({
  invoice,
  payment,
  method,
  amountTendered = 0,
  change = 0,
  onClose,
  onSuccess,
}: ReceiptViewProps) {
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

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    // For now, just show the print dialog
    window.print();
  };

  const handleSuccess = () => {
    onSuccess?.();
    onClose();
  };

  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-PT', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeStr = now.toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl print:max-w-none">
        <DialogHeader className="print:pb-4">
          <DialogTitle className="print:text-2xl">Receipt</DialogTitle>
        </DialogHeader>

        {/* Printable Receipt */}
        <div className="space-y-6 p-6 bg-white print:p-0 print:bg-white print:space-y-8" id="receipt-content">
          {/* Header */}
          <div className="text-center border-b pb-4 print:pb-6">
            <h1 className="text-2xl font-bold text-slate-900 print:text-3xl">AutoGP Workshop</h1>
            <p className="text-sm text-slate-600 print:text-base">Service Receipt</p>
          </div>

          {/* Receipt Details */}
          <div className="grid grid-cols-2 gap-4 text-sm print:text-base print:gap-6">
            <div>
              <p className="text-slate-600">Receipt Number</p>
              <p className="font-mono font-bold text-lg">{payment.receiptNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-600">Date & Time</p>
              <p className="font-mono font-bold">{dateStr} {timeStr}</p>
            </div>
          </div>

          {/* Customer & Invoice */}
          <div className="border-t border-b py-4 print:py-6">
            <div className="grid grid-cols-2 gap-4 text-sm print:text-base print:gap-6">
              <div>
                <p className="text-slate-600 text-xs print:text-sm">Customer</p>
                <p className="font-semibold">{invoice.customerName}</p>
              </div>
              <div>
                <p className="text-slate-600 text-xs print:text-sm">Invoice Number</p>
                <p className="font-mono font-bold">{invoice.invoiceNumber}</p>
              </div>
              <div>
                <p className="text-slate-600 text-xs print:text-sm">Job Number</p>
                <p className="font-mono">{invoice.jobNumber}</p>
              </div>
              {invoice.vehicleReg && (
                <div>
                  <p className="text-slate-600 text-xs print:text-sm">Vehicle</p>
                  <p className="font-mono">{invoice.vehicleReg}</p>
                </div>
              )}
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-3 print:space-y-4">
            <div className="flex justify-between text-lg print:text-2xl font-bold border-t-2 border-b-2 py-4 print:py-6">
              <span>Invoice Amount:</span>
              <span className="text-green-700">{fmtAOA(Number(invoice.total))}</span>
            </div>

            <div className="text-sm print:text-base">
              <div className="flex justify-between mb-2">
                <span className="text-slate-600">Payment Method:</span>
                <span className="font-semibold capitalize">{method.replace('-', ' ')}</span>
              </div>

              {method === 'cash' && (
                <>
                  <div className="flex justify-between mb-2">
                    <span className="text-slate-600">Amount Tendered:</span>
                    <span className="font-semibold">{fmtAOA(amountTendered)}</span>
                  </div>
                  <div className="flex justify-between bg-green-50 p-2 rounded text-green-700 font-bold">
                    <span>Change:</span>
                    <span>{fmtAOA(change)}</span>
                  </div>
                </>
              )}

              {(method !== 'cash' && payment.receiptNumber) && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Reference:</span>
                  <span className="font-mono">{payment.receiptNumber}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="text-center text-xs text-slate-500 border-t pt-4 print:pt-6">
            <p>Thank you for your business!</p>
            <p className="mt-2">Please retain this receipt for your records.</p>
          </div>
        </div>

        <DialogFooter className="print:hidden gap-2">
          <Button
            variant="outline"
            onClick={handleDownload}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Print/Save
          </Button>
          <Button
            onClick={handleSuccess}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
