# AutoGP Invoicing & AR Workflow - Complete Solution Summary

## Overview

This document consolidates the analysis, root causes, and solutions for three interconnected invoicing issues in the AutoGP workshop management system.

---

# BUG 1: Invoiced Jobs Still Appearing on Invoice Page

## The Problem
After a job is marked as "Invoiced," it continues to appear on the invoicing page even after page refresh.

## Root Cause Analysis

| Factor | Current State | Problem |
|--------|---------------|---------|
| **Data Source** | In-memory sample data (`SAMPLE_INVOICES`) | Not persisted to database |
| **Query Logic** | Filters invoice status but doesn't filter jobs | No check for `job.invoiceId` |
| **State Persistence** | Local React state only | Lost on page refresh |
| **Database** | Job status field exists but not utilized | No link between Job and Invoice |

## The Core Issue
```typescript
// CustomerInvoicing.tsx (Current - BROKEN)
const [invoices, setInvoices] = useState<Invoice[]>(SAMPLE_INVOICES);
const pendingInvoices = invoices.filter(inv => inv.status === 'pending');

// Problem: After user creates invoice:
// 1. Local state updates
// 2. User refreshes page
// 3. Component re-mounts
// 4. Loads SAMPLE_INVOICES again
// 5. Job still in the sample data ❌
```

## The Solution

### Architecture: Three-Layer Fix

**Layer 1: Database Schema**
```prisma
model Invoice {
  id            Int    @id @default(autoincrement())
  invoiceNumber String @unique
  jobId         Int    @unique           // Links to Job
  job           Job    @relation(...)    // Bidirectional
  status        String @default("pending")
  // ... other fields
}

model Job {
  // ... existing fields
  invoiceId     Int?        // Which invoice this job was invoiced to
  invoice       Invoice?    // Reverse relation
  paymentStatus String      // 'unpaid', 'partially-paid', 'paid'
}
```

**Layer 2: Persistence via API**
```typescript
// POST /api/invoices
// Atomically:
// 1. Create Invoice record
// 2. Update Job.invoiceId = invoice.id
// 3. Update Job.status = 'invoiced'
// 4. Update Job.paymentStatus = 'unpaid'
// Both succeed or both fail (transaction-like)
```

**Layer 3: Database-Driven UI**
```typescript
// GET /api/jobs/ready-for-invoicing
const readyForInvoicing = await prisma.job.findMany({
  where: {
    status: 'completed',    // Only completed jobs
    invoiceId: null         // That haven't been invoiced
  }
});

// Result: No invoiced job can appear, ever
// Because the query explicitly filters them out
```

## Why This Works

| Scenario | Before | After |
|----------|--------|-------|
| **Create invoice** | Local state updated | Database persisted ✅ |
| **Refresh page** | Loads sample data | Queries DB with WHERE invoiceId IS NULL |
| **Job visibility** | Depends on local state | Depends on DB record |
| **Concurrent users** | Race conditions possible | Database ensures consistency |

---

# FEATURE 2: View Job Card from Invoice Screen

## The Requirement
When invoicing a completed job, the technician's clocked hours must be verifiable before invoice is confirmed.

## The UX Flow

```
┌─────────────────────────────┐
│  Invoice Queue              │
├─────────────────────────────┤
│ INV-202605-0001             │
│ Customer: John Smith        │
│ Amount: 1,500 AOA           │
│ [View Job Card] ← New       │
│ [Record Payment] ← New      │
└─────────────────────────────┘
         │
         ├─ Opens Modal ─→ ┌──────────────────────────┐
         │                 │ Job Card Preview         │
         │                 ├──────────────────────────┤
         │                 │ JOB-202605-0001          │
         │                 │ Technician: Mike R.      │
         │                 │                          │
         │                 │ Work Items:              │
         │                 │ • Oil Filter: 5,000 AOA  │
         │                 │ • Labour 3h: 15,000 AOA  │
         │                 │ Subtotal: 20,000 AOA     │
         │                 │ VAT (14%): 2,800 AOA     │
         │                 │ Total: 22,800 AOA        │
         │                 │                          │
         │                 │ Clocking Records:        │
         │                 │ ────────────────────     │
         │                 │ Technician: Mike R.      │
         │                 │ Clock-In: 2026-05-06     │
         │                 │           08:00          │
         │                 │ Clock-Out: 2026-05-06    │
         │                 │            12:15         │
         │                 │ Total: 4.25 hours        │
         │                 │                          │
         │                 │ [Close & Return]         │
         │                 └──────────────────────────┘
```

## Implementation

### Component: `JobCardPreviewModal.tsx`
- Modal presentation (not full page)
- Read-only view of job details and items
- Display clocking records with durations
- "Close & Return" preserves invoice context

### New API Route: `GET /api/jobs/[id]/clocking`
```typescript
// Fetch clocking records for a job
const clockEntries = await prisma.clockEntry.findMany({
  where: { jobId },
  include: {
    activities: true
  },
  orderBy: { clockInTime: 'asc' }
});
```

### Calculation: Total Hours Verification
```typescript
const totalHours = clockEntries.reduce((sum, clock) => {
  if (clock.clockOutTime) {
    const minutes = (clock.clockOutTime - clock.clockInTime) / 60000;
    const hours = minutes / 60;
    return sum + hours;
  }
  return sum;
}, 0);

// Compare with job items:
const jobLabourHours = job.items
  .filter(i => i.isLabor)
  .reduce((sum, i) => sum + (i.estimatedHours || 0), 0);

// Alert if mismatch
if (Math.abs(totalHours - jobLabourHours) > 0.5) {
  alert(`⚠️ Hours mismatch: Clocked ${totalHours}h vs Quoted ${jobLabourHours}h`);
}
```

---

# FEATURE 3: Customer Payment Tracking & Credit Management

## The Scope

This is a full **Accounts Receivable (AR)** module supporting:
1. **Payment Receipting**: Record, track, and receipt all payments
2. **Credit Accounts**: Multi-invoice credit customer management
3. **Payment Allocation**: Flexible split payments across invoices
4. **Reconciliation**: Monthly AR reconciliation with exports

## Data Model Architecture

```
Job (completed)
    ↓
Invoice (created)
    ├─ Multiple Payments can apply
    ├─ Multiple PaymentAllocations
    └─ Linked to CustomerAccount
    
Payment (one received)
    ├─ Single invoice (1:1)
    ├─ Multiple allocations (1:M)
    │   (allows split to multiple invoices)
    └─ Receipt generated (PDF)
    
CustomerAccount
    ├─ Credit limit
    ├─ Account status (current, overdue, suspended)
    ├─ Running balance
    ├─ Unallocated payment tracking
    └─ Multiple invoices
```

### Prisma Models Required

```prisma
model Payment {
  id              Int
  paymentNumber   String @unique
  invoiceId       Int
  invoice         Invoice @relation(...)
  customerId      Int
  amount          Decimal
  paymentDate     DateTime
  method          String  // 'cash' | 'bank-transfer' | 'cheque' | 'mobile-money'
  reference       String? // bank ref, cheque number
  receiptNumber   String @unique
  allocations     PaymentAllocation[] // Split allocations
}

model PaymentAllocation {
  id        Int
  paymentId Int
  payment   Payment @relation(...)
  invoiceId Int
  invoice   Invoice @relation(...)
  amount    Decimal
}

model CustomerAccount {
  id                  Int
  customerId          Int @unique
  creditLimit         Decimal
  accountStatus       String // 'current', 'overdue', 'suspended'
  totalOutstanding    Decimal
  unallocatedPayment  Decimal
  lastPaymentDate     DateTime?
}
```

## 3A: Payment Receipting Flow

```
User: "Record Payment" (Invoice £22,800)
         ↓
Dialog: Enter amount (£22,800), method (cash), reference
         ↓
Backend: 
  1. Create Payment record
  2. Create PaymentAllocation (full amount to invoice)
  3. Update Invoice.status = 'paid'
  4. Update Job.paymentStatus = 'paid'
  5. Generate PDF receipt
         ↓
UI: Download receipt + Show confirmation
```

### Receipt Template
```
PAYMENT RECEIPT
───────────────
Receipt #: REC-202605-0001
Date: 2026-05-06
Received from: John Smith

Invoice #     Amount      Method     Reference
INV-202605-1  22,800 AOA  Cash       —

Total Received: 22,800 AOA
Outstanding Balance: 0 AOA

Terms: Net 30
Thank you!
```

## 3B: Credit Account Management

### Customer View: Current Account
```
Customer: ACME Logistics
Credit Limit: 500,000 AOA
Available Credit: 234,500 AOA
Account Status: CURRENT ✅

Outstanding Invoices:
INV-202605-0001  250,000 AOA  Due 2026-06-01 (Current)
INV-202605-0002  15,500 AOA   Due 2026-05-25 (Overdue 11 days)

Unallocated Payment: 5,000 AOA → [Allocate]
```

### Account Suspension Logic
```typescript
if (account.accountStatus === 'suspended') {
  // Prevent new jobs
  throw new Error('Cannot create job: Customer account suspended');
}

// Account becomes suspended when:
1. totalOutstanding > creditLimit, OR
2. Most overdue invoice > 60 days late, OR
3. Manually flagged by admin

// Can only be unsuspended by:
1. Payment bringing balance below limit, OR
2. Admin approval
```

## 3C: Payment Allocation

### Split Payment Scenario
```
Payment Received: 50,000 AOA

Outstanding Invoices:
□ INV-202605-0001: 40,000 AOA → [Allocate: 40,000]
□ INV-202605-0002: 15,000 AOA → [Allocate: 10,000]
□ INV-202605-0003: 8,500 AOA  → [Allocate: —]

Total Allocated: 50,000 AOA ✅
Unallocated: 0 AOA

Result:
- INV-202605-0001: PAID (40,000/40,000)
- INV-202605-0002: PARTIALLY PAID (10,000/15,000)
- INV-202605-0003: OUTSTANDING (0/8,500)
```

## 3D: Reconciliation View

### Query & Report
```sql
SELECT 
  COUNT(*) as total_invoices,
  SUM(total) as total_invoiced,
  SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END) as total_paid,
  SUM(CASE WHEN status IN ('pending', 'overdue') THEN total ELSE 0 END) as outstanding
FROM Invoice
WHERE dateIssued BETWEEN @dateFrom AND @dateTo
  AND (customerId = @customerId OR @customerId IS NULL)

-- Plus detailed lists of:
-- 1. Overdue invoices (>30 days)
-- 2. Unreconciled payments (received but unallocated)
-- 3. Partially paid invoices
```

### Reconciliation Output (Exportable)
```
┌─ RECONCILIATION REPORT ──────────────────────┐
│ Period: 2026-05-01 to 2026-05-31            │
│ Generated: 2026-06-05                       │
├──────────────────────────────────────────────┤
│ SUMMARY                                      │
│ Total Invoiced:        2,500,000 AOA        │
│ Total Received:        1,850,000 AOA        │
│ Total Outstanding:       650,000 AOA        │
│ Unreconciled Payments:   125,000 AOA        │
│                                              │
│ OVERDUE INVOICES (16 items)                 │
│ INV-202605-0002   15,500 AOA   11 days late│
│ INV-202605-0003    8,500 AOA   6 days late │
│ ...                                          │
│                                              │
│ UNRECONCILED PAYMENTS (3 items)             │
│ REC-202605-0008  125,000 AOA  Unallocated  │
│ ...                                          │
│                                              │
│ [Export PDF] [Export Excel]                 │
└──────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: Bug Fix (Critical)
**Files to create/modify:**
- ✅ `prisma/schema.prisma` - Invoice model + job relations
- ✅ `src/app/api/invoices/route.ts` - CRUD operations
- ✅ `src/app/api/jobs/ready-for-invoicing/route.ts` - Query jobs to invoice
- ⏳ `src/components/CustomerInvoicing.tsx` - Update to use API

**Key Achievement:** Invoiced jobs never reappear after page refresh

**Blocking:** Must run `npx prisma migrate dev --name add_invoice_model`

### Phase 2: Job Card Preview (High Priority)
**Files to create:**
- `src/components/JobCardPreviewModal.tsx`
- `src/app/api/jobs/[id]/clocking/route.ts`

**Key Achievement:** Verify clocking hours before invoicing

### Phase 3: Payment Tracking (High Priority)
**Files to create:**
- Add `Payment`, `PaymentAllocation` models to schema
- `src/components/PaymentRecordingDialog.tsx`
- `src/app/api/invoices/[id]/payments/route.ts`
- `src/lib/receipt-generator.ts`

**Key Achievement:** Generate receipts, track partial payments

### Phase 4: Credit Management (Medium Priority)
**Files to create:**
- Add `CustomerAccount` model to schema
- `src/components/accounting/CustomerCurrentAccount.tsx`
- `src/app/api/customers/[id]/account/route.ts`
- Job creation guard for suspended accounts

**Key Achievement:** Prevent sales to over-extended customers

### Phase 5: Payment Allocation (Medium Priority)
**Files to create:**
- `src/components/PaymentAllocationDialog.tsx`
- `src/app/api/payments/[id]/allocate/route.ts`

**Key Achievement:** Flexible split payment allocations

### Phase 6: Reconciliation (Low Priority)
**Files to create:**
- `src/components/accounting/ReconciliationView.tsx`
- `src/app/api/reconciliation/route.ts`
- PDF/Excel export modules

**Key Achievement:** Monthly AR reporting

---

## Critical Success Factors

1. **Database First**: All changes must persist to database, not just UI state
2. **Atomicity**: Invoice + Job status update must succeed together
3. **Query Design**: Use WHERE clauses to exclude invoiced/paid items
4. **Validation**: Server-side validation of amounts and allocations
5. **Audit Trail**: Log all payment and allocation changes
6. **Decimal Precision**: Use Decimal type, never Float for money

---

## Testing Strategy

### Unit Tests
- Payment calculation with tax
- Partial payment logic
- Account status determination
- Overdue calculation

### Integration Tests
- Create invoice from job → Job marked invoiced → Not queryable again
- Record payment → Invoice status updated → Receipt generated
- Allocate payment across multiple invoices
- Unallocated payment held as credit
- Job creation blocked for suspended accounts

### E2E Tests
- Full workflow: Job → Invoice → Payment → Receipt
- Credit account: Invoice → Partial payment → Allocation → Outstanding
- Reconciliation accuracy
- Exports (PDF, Excel)

---

## Summary

**Bug 1** is solved by persisting invoice data to the database and querying only non-invoiced jobs.

**Feature 2** adds job card inspection within the invoice workflow, allowing users to verify technician hours before confirming invoices.

**Feature 3** builds a complete AR system supporting cash and credit customers, flexible payment allocation, credit limits, and reconciliation reporting.

All three improvements are architecturally interconnected and share the same database foundation. Implementation should follow the phase order, starting with the critical bug fix and building toward full AR capabilities.

