# AutoGP Invoicing & Accounts Receivable Workflow

## Executive Summary

This document outlines three interconnected improvements to the invoicing and payment workflow:

1. **BUG FIX**: Invoiced jobs still appearing on invoice page
2. **FEATURE**: View job card details + clocking records from invoice screen
3. **FEATURE**: Full AR workflow (payments, credit accounts, reconciliation)

---

## BUG 1: Invoiced Jobs Appearing on Invoice Page

### Root Cause Analysis

**Current Issue:**
- The `CustomerInvoicing` component shows sample data in memory
- After marking a job as "invoiced" and creating an invoice, the job is still visible
- No filtering based on actual Job status in database

**Evidence:**
```typescript
// CustomerInvoicing.tsx line 160-172
const [invoices, setInvoices] = useState<Invoice[]>(SAMPLE_INVOICES);
const pendingInvoices = invoices.filter(inv => inv.status === 'pending');
```

**Problem:**
1. Component uses in-memory sample data, not database
2. No query to fetch jobs with status !== 'invoiced'
3. After invoicing, only local state updates, not persisted
4. Page refresh brings back the "stale" data

### Solution

**Step 1: Add Invoice Model to Prisma Schema**
```prisma
model Invoice {
  id              Int      @id @default(autoincrement())
  invoiceNumber   String   @unique
  jobId           Int      @unique
  job             Job      @relation(fields: [jobId], references: [id])
  customerId      Int
  customerName    String
  jobNumber       String
  amount          Decimal  @db.Decimal(10, 2)
  taxAmount       Decimal  @db.Decimal(10, 2)
  total           Decimal  @db.Decimal(10, 2)
  dateIssued      DateTime @default(now())
  dueDate         DateTime
  status          String   @default("pending") // pending, paid, partially-paid, overdue
  notes           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  payments        Payment[]
}
```

**Step 2: Update Job Model**
- Add: `invoiceId Int?` and `invoiceStatus String?` fields
- Add: `paymentStatus` field ('unpaid' | 'partially-paid' | 'paid')

**Step 3: Modify Query to Filter Invoiced Jobs**
```typescript
// Instead of filtering Invoices, query Jobs with status !== 'invoiced'
const readyForInvoicing = await prisma.job.findMany({
  where: {
    status: {
      in: ['completed']  // Only completed, not-yet-invoiced jobs
    },
    invoiceId: null  // No invoice created yet
  },
  orderBy: { actualCompletionDate: 'desc' }
});
```

**Step 4: Persist Invoice Creation**
```typescript
// When user creates invoice:
const invoice = await prisma.invoice.create({
  data: {
    invoiceNumber: generateInvoiceNumber(),
    jobId: job.id,
    customerId: job.customerId,
    customerName: job.customerName,
    jobNumber: job.jobNumber,
    amount: job.subtotal,
    taxAmount: job.vatAmount,
    total: job.total,
    dueDate: new Date(Date.now() + 30 * 86400000)
  }
});

// Also update Job record
await prisma.job.update({
  where: { id: job.id },
  data: {
    status: 'invoiced',
    invoiceId: invoice.id
  }
});
```

---

## FEATURE 2: Open Job Card from Invoice Screen

### Data Flow

```
Invoice List (Read-only)
    ├─ Invoice #INV-202605-0001
    │  ├─ Customer: John Smith
    │  ├─ Job: JOB-202605-0001
    │  ├─ Amount: 1,500 AOA
    │  └─ [View Job Card] ←─── NEW ACTION
    │
    └─ Job Card Modal (Read-only)
        ├─ Service Type: Full Service
        ├─ Technician: Mike Rodriguez
        ├─ Job Items
        │  ├─ Oil Filter (5,000 AOA)
        │  └─ Labour: 3 hours (15,000 AOA)
        │
        ├─ Clocking Records ←─── NEW SECTION
        │  ├─ Technician: Mike Rodriguez
        │  ├─ Clock-In: 2026-05-06 08:00
        │  ├─ Clock-Out: 2026-05-06 12:15
        │  └─ Total Hours: 4.25 (includes 0.25h break)
        │
        └─ [Close & Return to Invoice]
```

### Implementation

**New Component: JobCardPreviewModal**

```typescript
interface JobCardPreviewProps {
  jobId: number;
  isOpen: boolean;
  onClose: () => void;
}

export function JobCardPreviewModal({ jobId, isOpen, onClose }: JobCardPreviewProps) {
  const [job, setJob] = useState<Job | null>(null);
  const [clockRecords, setClockRecords] = useState<ClockEntry[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    
    // Fetch job details + clocking records
    Promise.all([
      fetch(`/api/jobs/${jobId}`).then(r => r.json()),
      fetch(`/api/jobs/${jobId}/clocking`).then(r => r.json())
    ]).then(([job, clocks]) => {
      setJob(job);
      setClockRecords(clocks);
    });
  }, [isOpen, jobId]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Job Card: {job?.jobNumber}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Job Details */}
          <Section title="Job Details">
            <Details job={job} />
          </Section>

          {/* Job Items */}
          <Section title="Work Items">
            <JobItemsTable items={job?.items} />
          </Section>

          {/* Clocking Records - READ-ONLY */}
          <Section title="Clocking Records">
            {clockRecords.length === 0 ? (
              <p className="text-slate-500">No clocking records found</p>
            ) : (
              <ClockingRecordsTable records={clockRecords} />
            )}
          </Section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close & Return to Invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

**Update CustomerInvoicing Component:**

```typescript
const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
const [showJobModal, setShowJobModal] = useState(false);

// In invoice table, add action button:
<Button
  size="sm"
  variant="outline"
  onClick={() => {
    setSelectedJobId(inv.jobId);
    setShowJobModal(true);
  }}
  className="text-xs"
>
  <Eye className="h-3.5 w-3.5 mr-1" />
  View Job Card
</Button>

// Render modal:
{selectedJobId && (
  <JobCardPreviewModal
    jobId={selectedJobId}
    isOpen={showJobModal}
    onClose={() => setShowJobModal(false)}
  />
)}
```

**New API Route: /api/jobs/[id]/clocking**

```typescript
// pages/api/jobs/[id]/clocking.ts
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const jobId = parseInt(params.id);

  try {
    const clockRecords = await prisma.clockEntry.findMany({
      where: { jobId },
      include: {
        activities: true  // Relation to TimeActivity
      },
      orderBy: { clockInTime: 'asc' }
    });

    return NextResponse.json(clockRecords);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch clocking records' }, { status: 500 });
  }
}
```

---

## FEATURE 3: Customer Payment Tracking, Receipting & Credit Management

### 3A: Payment Receipting

#### Data Models

```prisma
model Payment {
  id              Int      @id @default(autoincrement())
  paymentNumber   String   @unique
  invoiceId       Int
  invoice         Invoice  @relation(fields: [invoiceId], references: [id])
  customerId      Int
  customerName    String
  amount          Decimal  @db.Decimal(10, 2)
  paymentDate     DateTime
  method          String   // 'cash' | 'bank-transfer' | 'cheque' | 'mobile-money'
  reference       String?  // bank ref, cheque number, etc.
  notes           String?
  receiptNumber   String   @unique
  receiptPath     String?  // path to generated PDF
  createdAt       DateTime @default(now())
  
  allocations     PaymentAllocation[]
}

model PaymentAllocation {
  id        Int     @id @default(autoincrement())
  paymentId Int
  payment   Payment @relation(fields: [paymentId], references: [id], onDelete: Cascade)
  invoiceId Int
  invoice   Invoice @relation(fields: [invoiceId], references: [id])
  amount    Decimal @db.Decimal(10, 2)
  
  @@unique([paymentId, invoiceId])
}

model CustomerAccount {
  id              Int      @id @default(autoincrement())
  customerId      Int      @unique
  creditLimit     Decimal  @db.Decimal(10, 2)
  accountStatus   String   @default("current") // 'current' | 'overdue' | 'suspended'
  totalInvoiced   Decimal  @db.Decimal(12, 2) @default(0)
  totalPaid       Decimal  @db.Decimal(12, 2) @default(0)
  totalOutstanding Decimal @db.Decimal(12, 2) @default(0)
  unallocatedPayment Decimal @db.Decimal(10, 2) @default(0)
  lastPaymentDate DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

#### Payment Recording Component

```typescript
interface PaymentRecordingProps {
  invoice: Invoice;
  onPaymentRecorded: (payment: Payment) => void;
}

export function PaymentRecordingDialog({ invoice, onPaymentRecorded }: PaymentRecordingProps) {
  const [amount, setAmount] = useState(invoice.total);
  const [method, setMethod] = useState<'cash' | 'bank-transfer' | 'cheque' | 'mobile-money'>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const recordPayment = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/invoices/${invoice.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(amount),
          paymentDate: new Date().toISOString(),
          method,
          reference,
          notes
        })
      });

      if (!response.ok) throw new Error('Failed to record payment');
      
      const payment = await response.json();
      onPaymentRecorded(payment);
      
      // Generate and download receipt
      const receiptBlob = await generateReceipt(invoice, payment);
      downloadReceipt(receiptBlob, `receipt-${payment.paymentNumber}.pdf`);
      
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment for {invoice.invoiceNumber}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Display remaining balance */}
          <div className="p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-slate-600">Invoice Amount</p>
            <p className="text-xl font-bold text-blue-900">{formatCurrency(invoice.total)}</p>
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-sm font-medium mb-1">Amount Received *</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              step="0.01"
              min="0"
              max={invoice.total}
            />
            {parseFloat(amount) < invoice.total && (
              <p className="text-xs text-amber-600 mt-1">
                ⚠ Partial payment: Outstanding balance will be {formatCurrency(invoice.total - parseFloat(amount))}
              </p>
            )}
          </div>

          {/* Payment method */}
          <div>
            <label className="block text-sm font-medium mb-1">Payment Method *</label>
            <select value={method} onChange={(e) => setMethod(e.target.value as any)}>
              <option value="cash">Cash</option>
              <option value="bank-transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="mobile-money">Mobile Money</option>
            </select>
          </div>

          {/* Reference number */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Reference {method !== 'cash' && '*'}
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={
                method === 'bank-transfer' ? 'Bank transfer reference' :
                method === 'cheque' ? 'Cheque number' :
                method === 'mobile-money' ? 'Mobile reference' : ''
              }
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium mb-1">Notes (Optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 h-20 resize-none"
              placeholder="Any additional information..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline">Cancel</Button>
          <Button onClick={recordPayment} disabled={isLoading || !amount}>
            {isLoading ? 'Processing...' : 'Record Payment & Generate Receipt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 3B: Credit Customer Management

#### CustomerCurrentAccount Component

```typescript
interface CustomerAccountProps {
  customerId: number;
}

export function CustomerCurrentAccount({ customerId }: CustomerAccountProps) {
  const [account, setAccount] = useState<CustomerAccount | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    Promise.all([
      fetch(`/api/customers/${customerId}/account`).then(r => r.json()),
      fetch(`/api/customers/${customerId}/invoices`).then(r => r.json()),
      fetch(`/api/customers/${customerId}/payments`).then(r => r.json())
    ]).then(([acc, invs, pays]) => {
      setAccount(acc);
      setInvoices(invs);
      setPayments(pays);
    });
  }, [customerId]);

  if (!account) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      {/* Account Status Overview */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Credit Limit"
          value={formatCurrency(account.creditLimit)}
          color="blue"
        />
        <StatCard
          label="Total Outstanding"
          value={formatCurrency(account.totalOutstanding)}
          color={account.accountStatus === 'suspended' ? 'red' : 'amber'}
        />
        <StatCard
          label="Available Credit"
          value={formatCurrency(account.creditLimit - account.totalOutstanding)}
          color={account.totalOutstanding > account.creditLimit ? 'red' : 'green'}
        />
        <StatCard
          label="Status"
          value={account.accountStatus.toUpperCase()}
          color={statusColor(account.accountStatus)}
        />
      </div>

      {/* Warning if suspended */}
      {account.accountStatus === 'suspended' && (
        <Alert className="border-red-300 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <p className="text-red-700">
            This customer account is SUSPENDED. No new jobs can be created.
          </p>
        </Alert>
      )}

      {/* Account Ledger (Chronological) */}
      <Card>
        <CardHeader>
          <CardTitle>Account Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <AccountLedgerTable invoices={invoices} payments={payments} />
        </CardContent>
      </Card>

      {/* Unallocated Payments */}
      {account.unallocatedPayment > 0 && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="pt-6">
            <p className="text-sm text-slate-600 mb-1">Unallocated Payment</p>
            <p className="text-2xl font-bold text-blue-900">
              {formatCurrency(account.unallocatedPayment)}
            </p>
            <Button size="sm" className="mt-3">
              Allocate to Invoices
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
```

### 3C: Payment Allocation

```typescript
interface AllocationProps {
  payment: Payment;
  invoices: Invoice[];
  onComplete: () => void;
}

export function PaymentAllocationDialog({ payment, invoices, onComplete }: AllocationProps) {
  const [allocations, setAllocations] = useState<Map<number, number>>(new Map());

  const outstandingInvoices = invoices.filter(
    inv => inv.status !== 'paid' && !inv.paidAmount
  );

  const totalAllocated = Array.from(allocations.values()).reduce((a, b) => a + b, 0);

  const allocatePayment = async () => {
    try {
      await fetch(`/api/payments/${payment.id}/allocate`, {
        method: 'POST',
        body: JSON.stringify(
          Array.from(allocations.entries()).map(([invoiceId, amount]) => ({
            invoiceId,
            amount
          }))
        )
      });
      onComplete();
    } catch (error) {
      alert('Failed to allocate payment');
    }
  };

  return (
    <Dialog>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Allocate Payment {payment.paymentNumber}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-green-50 rounded-lg">
            <p className="text-sm text-slate-600">Total Payment Received</p>
            <p className="text-2xl font-bold text-green-900">
              {formatCurrency(payment.amount)}
            </p>
          </div>

          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium">Outstanding Invoices</label>
              <span className="text-sm text-slate-600">
                Allocated: {formatCurrency(totalAllocated)} / {formatCurrency(payment.amount)}
              </span>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {outstandingInvoices.map(invoice => (
                <div key={invoice.id} className="flex items-center gap-3 p-3 border rounded-lg">
                  <input
                    type="checkbox"
                    checked={allocations.has(invoice.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setAllocations(new Map(allocations).set(invoice.id, invoice.total));
                      } else {
                        const newAlloc = new Map(allocations);
                        newAlloc.delete(invoice.id);
                        setAllocations(newAlloc);
                      }
                    }}
                  />

                  <div className="flex-1 min-w-0">
                    <p className="font-mono font-semibold text-sm">{invoice.invoiceNumber}</p>
                    <p className="text-xs text-slate-500">{invoice.jobNumber}</p>
                  </div>

                  {allocations.has(invoice.id) ? (
                    <input
                      type="number"
                      value={allocations.get(invoice.id)}
                      onChange={(e) => {
                        const newAlloc = new Map(allocations);
                        newAlloc.set(invoice.id, parseFloat(e.target.value));
                        setAllocations(newAlloc);
                      }}
                      className="w-24 border rounded px-2 py-1 text-right text-sm"
                      min="0"
                      max={invoice.total}
                    />
                  ) : (
                    <span className="text-right font-bold text-sm w-24">
                      {formatCurrency(invoice.total)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {totalAllocated < payment.amount && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <p className="text-sm">
                Unallocated: {formatCurrency(payment.amount - totalAllocated)} will be held as credit
              </p>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline">Cancel</Button>
          <Button onClick={allocatePayment}>
            Complete Allocation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 3D: Reconciliation View

```typescript
interface ReconciliationFilters {
  dateFrom?: string;
  dateTo?: string;
  customerId?: number;
  method?: string;
}

export function ReconciliationView() {
  const [filters, setFilters] = useState<ReconciliationFilters>({});
  const [data, setData] = useState<ReconciliationData | null>(null);

  useEffect(() => {
    const query = new URLSearchParams();
    if (filters.dateFrom) query.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) query.append('dateTo', filters.dateTo);
    if (filters.customerId) query.append('customerId', filters.customerId.toString());
    if (filters.method) query.append('method', filters.method);

    fetch(`/api/reconciliation?${query}`)
      .then(r => r.json())
      .then(setData);
  }, [filters]);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <input
              type="date"
              value={filters.dateFrom || ''}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              placeholder="From"
            />
            <input
              type="date"
              value={filters.dateTo || ''}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              placeholder="To"
            />
            {/* Customer and Method selects */}
          </div>
        </CardContent>
      </Card>

      {/* Summary */}
      {data && (
        <>
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Total Invoiced" value={formatCurrency(data.totalInvoiced)} />
            <StatCard label="Total Received" value={formatCurrency(data.totalReceived)} />
            <StatCard label="Total Outstanding" value={formatCurrency(data.totalOutstanding)} />
            <StatCard label="Unreconciled" value={formatCurrency(data.unreconciled)} />
          </div>

          {/* Detailed breakdown tables */}
          <Card>
            <CardHeader>
              <CardTitle>Overdue Invoices ({data.overdueInvoices.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <OverdueInvoicesTable invoices={data.overdueInvoices} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Unreconciled Payments ({data.unreconciled.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <UnreconciledPaymentsTable payments={data.unreconciled} />
            </CardContent>
          </Card>

          {/* Export buttons */}
          <div className="flex gap-2">
            <Button onClick={() => exportPDF(data)}>
              <Download className="h-4 w-4 mr-2" /> Export PDF
            </Button>
            <Button onClick={() => exportExcel(data)}>
              <Download className="h-4 w-4 mr-2" /> Export Excel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
```

---

## Implementation Roadmap

### Phase 1: Core Invoicing Fix (CRITICAL)
- [ ] Create `Invoice` model in Prisma
- [ ] Create `/api/invoices` endpoint
- [ ] Update `CustomerInvoicing` to query database
- [ ] Add filter to exclude invoiced jobs
- [ ] Migration: `npx prisma migrate dev --name add_invoice_model`

### Phase 2: Job Card Preview (HIGH PRIORITY)
- [ ] Create `/api/jobs/[id]/clocking` endpoint
- [ ] Build `JobCardPreviewModal` component
- [ ] Integrate into `CustomerInvoicing`
- [ ] Add read-only clocking display
- [ ] Test with sample job data

### Phase 3: Payment Tracking (HIGH PRIORITY)
- [ ] Create `Payment` and `PaymentAllocation` models
- [ ] Create `/api/invoices/[id]/payments` endpoint
- [ ] Build `PaymentRecordingDialog` component
- [ ] Generate receipt PDF
- [ ] Update invoice status based on payments

### Phase 4: Credit Management (MEDIUM PRIORITY)
- [ ] Create `CustomerAccount` model
- [ ] Create `/api/customers/[id]/account` endpoint
- [ ] Build `CustomerCurrentAccount` component
- [ ] Add account status logic
- [ ] Prevent job creation for suspended accounts

### Phase 5: Payment Allocation (MEDIUM PRIORITY)
- [ ] Build `PaymentAllocationDialog` component
- [ ] Create `/api/payments/[id]/allocate` endpoint
- [ ] Handle split allocations
- [ ] Track unallocated payments

### Phase 6: Reconciliation (LOW PRIORITY)
- [ ] Create `/api/reconciliation` endpoint
- [ ] Build `ReconciliationView` component
- [ ] Implement PDF/Excel export
- [ ] Add filtering and sorting

---

## File Changes Summary

### New Files
- `src/components/JobCardPreviewModal.tsx`
- `src/components/PaymentRecordingDialog.tsx`
- `src/components/PaymentAllocationDialog.tsx`
- `src/components/accounting/CustomerCurrentAccount.tsx` (or enhance existing)
- `src/components/accounting/ReconciliationView.tsx` (or new)
- `src/lib/receipt-generator.ts`
- `src/app/api/invoices/route.ts`
- `src/app/api/invoices/[id]/payments/route.ts`
- `src/app/api/jobs/[id]/clocking/route.ts`
- `src/app/api/customers/[id]/account/route.ts`
- `src/app/api/customers/[id]/payments/route.ts`
- `src/app/api/payments/[id]/allocate/route.ts`
- `src/app/api/reconciliation/route.ts`
- `prisma/migrations/[timestamp]_add_payment_models/migration.sql`

### Modified Files
- `prisma/schema.prisma` (add new models)
- `src/components/CustomerInvoicing.tsx` (integrate new features)
- `src/app/page.tsx` (add new routes/views if needed)

---

## Database Considerations

### Decimal Precision
- Use `Decimal` for all monetary fields to avoid floating-point rounding errors
- Standard: `Decimal(12, 2)` for large amounts, `Decimal(10, 2)` for unit prices

### Indexes
```sql
CREATE INDEX idx_invoice_status ON Invoice(status);
CREATE INDEX idx_invoice_jobId ON Invoice(jobId);
CREATE INDEX idx_payment_invoiceId ON Payment(invoiceId);
CREATE INDEX idx_payment_customerId ON Payment(customerId);
CREATE INDEX idx_customerAccount_customerId ON CustomerAccount(customerId);
```

### Constraints
- Ensure `payment.amount <= invoice.total` (business rule)
- Ensure sum of allocations <= payment.amount
- Ensure invoice due date > issued date

---

## Testing Checklist

### Unit Tests
- [ ] Payment calculation with tax
- [ ] Partial payment allocation
- [ ] Account status determination
- [ ] Overdue calculation

### Integration Tests
- [ ] Create invoice from completed job
- [ ] Record payment and update invoice status
- [ ] Allocate payment to multiple invoices
- [ ] Unallocated payment held as credit
- [ ] Account suspension prevents new jobs

### E2E Tests
- [ ] Full flow: Job → Invoice → Payment → Receipt
- [ ] Credit account workflow: Invoice → Partial payment → Allocation → Outstanding
- [ ] Reconciliation accuracy
- [ ] PDF/Excel export

---

## Security Considerations

1. **Authorization**: Ensure only authorized users can view/modify payments
2. **Audit Trail**: Log all payment and allocation changes
3. **Validation**: Server-side validation on all monetary amounts
4. **Encryption**: Store payment references securely
5. **Receipt URLs**: Use signed/temporary URLs for receipt PDFs

