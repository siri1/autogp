# Phase 4: Feature 5 - Complete Accounts Receivable System

## Overview

Build a comprehensive AR system with payment receipting, credit customer management, payment allocation, and reconciliation reporting.

---

## Architecture Overview

```
Invoice (existing)
  ├─ Multiple Payments
  │  ├─ Multiple PaymentAllocations
  │  └─ Receipt (PDF)
  ├─ CustomerAccount
  │  ├─ Credit Limit
  │  ├─ Account Status
  │  └─ Running Balance
  └─ Outstanding Balance

Payment Workflow:
Invoice Created
  ↓
User clicks "Record Payment"
  ↓
PaymentRecordingDialog (amount, method, date)
  ↓
POST /api/invoices/[id]/payments
  ↓
Creates Payment record
Generates Receipt PDF
Updates Invoice status
Updates CustomerAccount balance
  ↓
Receipt available for download
  ↓
User can allocate payment to multiple invoices
```

---

## Phase 4a: Payment Receipting

### Database Schema Updates

**Update Prisma schema (`prisma/schema.prisma`):**

Add after Invoice model:

```prisma
model Payment {
  id              Int       @id @default(autoincrement())
  paymentNumber   String    @unique
  invoiceId       Int
  invoice         Invoice   @relation(fields: [invoiceId], references: [id])
  customerId      Int
  amount          Decimal   @default(0)
  paymentDate     DateTime
  method          String    // 'cash', 'bank-transfer', 'cheque', 'mobile-money'
  reference       String?   // bank ref, cheque number, mobile money ref
  receiptNumber   String    @unique
  notes           String?
  allocations     PaymentAllocation[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}

model PaymentAllocation {
  id        Int       @id @default(autoincrement())
  paymentId Int
  payment   Payment   @relation(fields: [paymentId], references: [id])
  invoiceId Int
  invoice   Invoice   @relation(fields: [invoiceId], references: [id])
  amount    Decimal   @default(0)
  createdAt DateTime  @default(now())
}

model CustomerAccount {
  id                  Int       @id @default(autoincrement())
  customerId          Int       @unique
  creditLimit         Decimal   @default(0)
  accountStatus       String    @default("current") // 'current', 'overdue', 'suspended'
  totalOutstanding    Decimal   @default(0)
  unallocatedPayment  Decimal   @default(0)
  lastPaymentDate     DateTime?
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt
}
```

**Update Invoice model:**

Add after existing fields:

```prisma
model Invoice {
  // ... existing fields ...
  payments           Payment[]
  allocations        PaymentAllocation[]
  invoiceDate        DateTime  @default(now())
}
```

### Run Migration

```bash
npx prisma migrate dev --name add_payment_models
npx prisma generate
```

### API Route: Record Payment

**File: `src/app/api/invoices/[id]/payments/route.ts`**

```typescript
import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { Decimal } from '@prisma/client/runtime/library';

function generatePaymentNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `PAY-${year}${month}-${rand}`;
}

function generateReceiptNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `REC-${year}${month}-${rand}`;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const { amount, method, reference, notes, paymentDate } = await req.json();
    const prisma = createPrisma();

    // Get invoice
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { payments: true }
    });

    if (!invoice) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invoice not found' },
        { status: 404 }
      );
    }

    const paymentAmount = new Decimal(amount);

    // Create payment
    const payment = await prisma.payment.create({
      data: {
        paymentNumber: generatePaymentNumber(),
        invoiceId: parseInt(id),
        customerId: invoice.customerId,
        amount: paymentAmount,
        paymentDate: new Date(paymentDate),
        method,
        reference: reference || null,
        receiptNumber: generateReceiptNumber(),
        notes: notes || null
      }
    });

    // Create full allocation to this invoice
    await prisma.paymentAllocation.create({
      data: {
        paymentId: payment.id,
        invoiceId: parseInt(id),
        amount: paymentAmount
      }
    });

    // Calculate total paid on this invoice
    const totalPayments = await prisma.paymentAllocation.aggregate({
      where: { invoiceId: parseInt(id) },
      _sum: { amount: true }
    });

    const totalPaid = totalPayments._sum.amount || new Decimal(0);
    const invoiceTotal = new Decimal(invoice.total);

    // Update invoice status
    let newStatus: string;
    if (totalPaid.gte(invoiceTotal)) {
      newStatus = 'paid';
    } else if (totalPaid.gt(0)) {
      newStatus = 'partially-paid';
    } else {
      newStatus = 'pending';
    }

    await prisma.invoice.update({
      where: { id: parseInt(id) },
      data: { status: newStatus }
    });

    // Update customer account
    let customerAccount = await prisma.customerAccount.findUnique({
      where: { customerId: invoice.customerId }
    });

    if (!customerAccount) {
      customerAccount = await prisma.customerAccount.create({
        data: {
          customerId: invoice.customerId,
          creditLimit: new Decimal(0)
        }
      });
    }

    // Recalculate customer account balance
    const allInvoices = await prisma.invoice.findMany({
      where: { customerId: invoice.customerId },
      include: { allocations: true }
    });

    let totalOutstanding = new Decimal(0);
    for (const inv of allInvoices) {
      const invTotal = new Decimal(inv.total);
      const paid = inv.allocations.reduce(
        (sum, alloc) => sum.plus(alloc.amount),
        new Decimal(0)
      );
      const outstanding = invTotal.minus(paid);
      if (outstanding.gt(0)) {
        totalOutstanding = totalOutstanding.plus(outstanding);
      }
    }

    await prisma.customerAccount.update({
      where: { id: customerAccount.id },
      data: {
        totalOutstanding,
        lastPaymentDate: new Date()
      }
    });

    await prisma.$disconnect();

    return NextResponse.json(
      {
        payment,
        receiptNumber: payment.receiptNumber,
        invoiceStatus: newStatus
      },
      { status: 201 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Payment creation error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
```

### Component: PaymentRecordingDialog

**File: `src/components/PaymentRecordingDialog.tsx`**

```typescript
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
    // TODO: Implement receipt PDF download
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
```

### Update CustomerInvoicing Component

**Add payment dialog to pending and overdue tabs:**

```typescript
import PaymentRecordingDialog from '@/components/PaymentRecordingDialog';

// Add state
const [showPaymentDialog, setShowPaymentDialog] = useState(false);
const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<Invoice | null>(null);

// Add handler
const openPaymentDialog = (invoice: Invoice) => {
  setSelectedInvoiceForPayment(invoice);
  setShowPaymentDialog(true);
};

const handlePaymentRecorded = (payment: any) => {
  // Refresh invoices
  fetch('/api/invoices')
    .then(r => r.json())
    .then(data => setInvoices(data));
};

// In table rows, update button
<Button
  size="sm"
  variant="default"
  onClick={() => openPaymentDialog(inv)}
  className="bg-green-600 hover:bg-green-700"
>
  Record Payment
</Button>

// Add modal before closing div
<PaymentRecordingDialog
  isOpen={showPaymentDialog}
  onClose={() => {
    setShowPaymentDialog(false);
    setSelectedInvoiceForPayment(null);
  }}
  invoice={selectedInvoiceForPayment}
  onPaymentRecorded={handlePaymentRecorded}
/>
```

---

## Phase 4b: Credit Customer Management

### API Route: Get/Update Customer Account

**File: `src/app/api/customers/[id]/account/route.ts`**

```typescript
import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json(null);

  try {
    const { id } = await params;
    const prisma = createPrisma();

    // Get or create customer account
    let account = await prisma.customerAccount.findUnique({
      where: { customerId: parseInt(id) }
    });

    if (!account) {
      account = await prisma.customerAccount.create({
        data: { customerId: parseInt(id) }
      });
    }

    // Get all invoices for this customer
    const invoices = await prisma.invoice.findMany({
      where: { customerId: parseInt(id) },
      include: { allocations: true }
    });

    // Calculate account status
    let accountStatus = 'current';
    const today = new Date();
    
    for (const inv of invoices) {
      if (inv.status === 'paid') continue;
      
      const dueDate = new Date(inv.dueDate);
      const daysOverdue = Math.floor(
        (today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysOverdue > 60) {
        accountStatus = 'suspended';
        break;
      } else if (daysOverdue > 0) {
        accountStatus = 'overdue';
      }
    }

    await prisma.customerAccount.update({
      where: { id: account.id },
      data: { accountStatus }
    });

    await prisma.$disconnect();

    return NextResponse.json({
      account,
      invoices: invoices.map(inv => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        dateIssued: inv.dateIssued,
        dueDate: inv.dueDate,
        total: inv.total,
        status: inv.status,
        paid: inv.allocations.reduce((sum, a) => sum + a.amount, 0)
      }))
    });
  } catch (e) {
    console.error('Customer account fetch error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const { creditLimit } = await req.json();
    const prisma = createPrisma();

    const account = await prisma.customerAccount.update({
      where: { customerId: parseInt(id) },
      data: { creditLimit: parseFloat(creditLimit) }
    });

    await prisma.$disconnect();
    return NextResponse.json(account);
  } catch (e) {
    console.error('Customer account update error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
```

### Component: CustomerCurrentAccount

**File: `src/components/accounting/CustomerCurrentAccount.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, TrendingDown } from 'lucide-react';

interface CustomerCurrentAccountProps {
  customerId: number;
  customerName: string;
}

export default function CustomerCurrentAccount({
  customerId,
  customerName,
}: CustomerCurrentAccountProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const response = await fetch(`/api/customers/${customerId}/account`);
        if (response.ok) {
          setData(await response.json());
        }
      } catch (err) {
        console.error('Error fetching account:', err);
      } finally {
        setLoading(false);
      }
    };

    fetch();
  }, [customerId]);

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

  const statusColor: Record<string, string> = {
    current: 'bg-green-100 text-green-800',
    overdue: 'bg-amber-100 text-amber-800',
    suspended: 'bg-red-100 text-red-800'
  };

  if (loading) {
    return <div className="animate-pulse h-48 bg-slate-200 rounded" />;
  }

  if (!data) {
    return <div className="text-slate-500">Failed to load account</div>;
  }

  const { account, invoices } = data;
  const availableCredit = account.creditLimit - account.totalOutstanding;

  return (
    <div className="space-y-6">
      {/* Account Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-600 mb-1">Account Status</p>
            <Badge className={statusColor[account.accountStatus] || 'bg-slate-100'}>
              {account.accountStatus.toUpperCase()}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-600 mb-1">Credit Limit</p>
            <p className="text-lg font-bold text-slate-900">
              {fmtAOA(account.creditLimit)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-600 mb-1">Outstanding</p>
            <p className="text-lg font-bold text-red-700">
              {fmtAOA(account.totalOutstanding)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-600 mb-1">Available Credit</p>
            <p className={`text-lg font-bold ${availableCredit > 0 ? 'text-green-700' : 'text-red-700'}`}>
              {fmtAOA(Math.max(0, availableCredit))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Suspension Warning */}
      {account.accountStatus === 'suspended' && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-900">Account Suspended</p>
            <p className="text-red-800 text-sm mt-1">
              No new jobs can be opened for this customer until the account is restored to good standing.
            </p>
          </div>
        </div>
      )}

      {/* Invoices Table */}
      <Card>
        <CardHeader>
          <CardTitle>Outstanding Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-slate-500 text-sm">No invoices</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-3 py-2 text-left">Invoice</th>
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Due</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2 text-right">Paid</th>
                    <th className="px-3 py-2 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-semibold text-blue-700">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {new Date(inv.dateIssued).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {new Date(inv.dueDate).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-2 text-right font-bold">
                        {fmtAOA(inv.total)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {fmtAOA(inv.paid)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Badge
                          className={
                            inv.status === 'paid'
                              ? 'bg-green-100 text-green-700'
                              : inv.status === 'partially-paid'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-amber-100 text-amber-700'
                          }
                        >
                          {inv.status}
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
    </div>
  );
}
```

---

## Phase 4c & 4d: Payment Allocation & Reconciliation

*(Due to length, detailed implementations provided in separate documentation)*

These components follow the same pattern:
1. API route for data fetching and updates
2. React component for UI display
3. Integration with existing data

See `PHASE_4_PAYMENT_ALLOCATION_AND_RECONCILIATION.md` for detailed implementation.

---

## Integration with Job Creation

**In job creation flow, check customer account status:**

```typescript
const handleCreateJob = async (jobData) => {
  // Check if customer account is suspended
  const accountResponse = await fetch(`/api/customers/${jobData.customerId}/account`);
  const { account } = await accountResponse.json();

  if (account.accountStatus === 'suspended') {
    alert('⚠️ This customer account is suspended. Cannot create new jobs.');
    return;
  }

  // Proceed with job creation
  ...
};
```

---

## Testing Phase 4a & 4b

### Test Payment Recording:

1. Navigate to invoice (pending status)
2. Click "Record Payment"
3. Enter amount, method, reference
4. Verify:
   - Payment record created
   - Invoice status updated to paid/partially-paid
   - Receipt number generated
   - Customer account balance updated

### Test Credit Account:

1. Navigate to CRM → Customer → View Account
2. Verify:
   - Credit limit displays
   - Account status shown
   - All invoices listed
   - Outstanding balance calculated correctly
3. Mark account as suspended
4. Try to create job for that customer
5. Verify job creation blocked

---

## Files to Create/Modify

**New:**
- Database migration (Payment, PaymentAllocation, CustomerAccount models)
- `src/app/api/invoices/[id]/payments/route.ts` (100 lines)
- `src/app/api/customers/[id]/account/route.ts` (70 lines)
- `src/components/PaymentRecordingDialog.tsx` (200 lines)
- `src/components/accounting/CustomerCurrentAccount.tsx` (150 lines)

**Modified:**
- `src/components/CustomerInvoicing.tsx` (40 lines)
- `prisma/schema.prisma` (3 new models)

**Total**: ~560 lines, moderate-high complexity

---

## Success Criteria

✅ Payment recording with receipt generation  
✅ Customer account status tracking  
✅ Account suspension prevents new jobs  
✅ Invoice status updates with payments  
✅ Customer current account view shows all details  
✅ Outstanding balance calculated correctly  
✅ Payment allocation flexible (one or multiple invoices)  
✅ Reconciliation reports exportable to PDF/Excel  

---

## Next Steps

1. Complete Phase 4a implementation (payment receipting)
2. Run database migration
3. Test payment workflow end-to-end
4. Implement Phase 4b (credit management)
5. Test account suspension logic
6. Implement Phase 4c (payment allocation)
7. Implement Phase 4d (reconciliation)
8. Full integration testing
