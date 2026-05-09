# AutoGP Invoicing & AR: Bugs 2-3 and Features 4-5 Analysis

## Current Status

**Bug 1** ✅ FIXED - Invoiced jobs no longer reappear (Phase 1 complete)

**Remaining Work:**
- Bug 2: Completed jobs not appearing in invoicing queue
- Bug 3: Cannot open completed job cards for parts/labour review
- Feature 4: Job card preview modal with clocking verification
- Feature 5: Full AR system (payments, receipting, credit management, reconciliation)

---

## BUG 2 Analysis: Completed Jobs Not Appearing in Invoicing Queue

### Root Cause

The job workflow has two disconnected data sources:

1. **QuotationsJobs Component** - Maintains `SAMPLE_JOBS` in-memory
   - Jobs exist here with status "completed"
   - This is where jobs are created and marked as completed
   - Changes only affect local state

2. **VehiclesInService Component** - Maintains `records` (in-memory)
   - Tracks stage progression: waiting-for-walkaround → in-progress → service-completion-review → waiting-for-collection
   - When approval happens, updates Job status in QuotationsJobs
   - But uses callbacks/props to propagate changes

3. **CustomerInvoicing Component** - Fetches from `/api/jobs/ready-for-invoicing`
   - Queries database where `status = 'completed' AND invoiceId IS NULL`
   - But the Job created in sample data never reaches the database

**The Problem**: When a job is marked as "Completed" in QuotationsJobs or approved in VehiclesInService, the change:
- ✅ Updates local component state
- ❌ Does NOT persist to database
- ❌ Therefore doesn't appear when CustomerInvoicing queries the database

### Solution

**Three layers needed:**

1. **Database Layer** - Persist job status changes
2. **API Layer** - Provide endpoint to mark job as completed
3. **Component Layer** - Call API when job transitions to completed

### Implementation Files

**New API Routes:**
- `src/app/api/jobs/[id]/status/route.ts` - Update job status to 'completed'

**Modified Components:**
- `src/components/VehiclesInService.tsx` - Call API when approving job completion
- `src/components/QuotationsJobs.tsx` - Call API when marking job as completed (if applicable)

### Code Changes Required

**API: POST /api/jobs/[id]/status**
```typescript
// Update job status to 'completed' and set actualCompletionDate
const job = await prisma.job.update({
  where: { id: jobId },
  data: {
    status: 'completed',
    actualCompletionDate: new Date()
  }
});
```

**Component: handleCompletionReviewApprove**
```typescript
const handleCompletionReviewApprove = async (notes: string) => {
  // Call API to persist job status
  await fetch(`/api/jobs/${matchingJobId}/status`, {
    method: 'POST',
    body: JSON.stringify({ status: 'completed' })
  });
  
  // Then update local state
  // Job immediately appears in CustomerInvoicing query
};
```

---

## BUG 3 Analysis: Cannot Open Completed Job Cards

### Root Cause

**Current implementation:**
- Job dialog can be opened via `openJobDialog(job)`
- But there's no restriction preventing it
- However, the parts/labour may be in JSON format not parsed
- Or the view doesn't support read-only mode properly

**Actual issues:**
1. When job status is 'completed', parts/labour data might not be accessible
2. No visual indicator that the card is in read-only mode
3. Edit/Add/Delete buttons might still be visible when they shouldn't be

### Solution

**Display completed job card as read-only modal with:**
1. Visual banner indicating "Read-Only - Job Completed"
2. Parts section showing all line items (read-only)
3. Labour section showing all labour operations (read-only)
4. Hide all edit/add/delete buttons

### Implementation Files

**Modified Components:**
- `src/components/QuotationsJobs.tsx` - Add read-only mode to job dialog

### Code Changes Required

**Job Dialog Enhancement:**
```typescript
const isReadOnly = selectedJob?.status === 'completed' || selectedJob?.status === 'invoiced';

return (
  <Dialog open={showJobDialog} onOpenChange={setShowJobDialog}>
    {isReadOnly && (
      <div className="bg-amber-50 border border-amber-200 p-3 text-amber-900 text-sm">
        <strong>Read-Only Mode:</strong> This job card is complete and cannot be edited.
      </div>
    )}
    
    {/* Parts section */}
    {jobItems.map(item => (
      <div key={item.id} className={isReadOnly ? 'opacity-75' : ''}>
        {/* Display part details */}
      </div>
    ))}
    
    {/* Buttons */}
    {!isReadOnly && (
      <Button onClick={...}>Add Parts</Button>
    )}
  </Dialog>
);
```

---

## FEATURE 4 Analysis: Job Card Preview from Invoice Screen

### Current Status

Phase 1 set up the invoicing queue. Now we need to:
1. Add "View Job Card" button on invoice row
2. Open job card in modal (not full page)
3. Show parts, labour, AND clocking records
4. Display hours comparison (clocked vs quoted)

### Implementation Plan

**New Component:**
- `src/components/JobCardPreviewModal.tsx` - Modal showing job details + clocking

**New API Route:**
- `GET /api/jobs/[id]` - Fetch full job details including items, clocking records

**Modified Components:**
- `src/components/CustomerInvoicing.tsx` - Add "View Job Card" button, show modal

### Code Structure

```typescript
// In CustomerInvoicing.tsx
<Button onClick={() => openJobCardPreview(invoice.jobId)}>
  View Job Card
</Button>

// JobCardPreviewModal.tsx shows:
// 1. Job header (number, customer, vehicle)
// 2. Parts section (table of all parts)
// 3. Labour section (table of all labour items)
// 4. Clocking section:
//    - Technician name
//    - Clock-in / Clock-out times
//    - Total hours logged
//    - Warning if hours mismatch quoted labour
// 5. "Close & Return to Invoice" button
```

---

## FEATURE 5 Analysis: Full AR Workflow

This is the largest feature, requiring:

### 5A - Payment Receipting

**Data Model:**
```prisma
model Payment {
  id              Int
  paymentNumber   String @unique
  invoiceId       Int
  invoice         Invoice @relation(...)
  customerId      Int
  amount          Decimal
  paymentDate     DateTime
  method          String  // 'cash', 'bank-transfer', 'cheque', 'mobile-money'
  reference       String?
  receiptNumber   String @unique
  notes           String?
  createdAt       DateTime @default(now())
}
```

**Flow:**
1. User clicks "Record Payment" on Invoice
2. Dialog captures: amount, date, method, reference
3. POST to `/api/invoices/[id]/payments` creates Payment record
4. Invoice.status updated to 'paid' or 'partially-paid'
5. PDF receipt generated and offered for download

### 5B - Credit Customer Management

**Data Model:**
```prisma
model CustomerAccount {
  id                  Int
  customerId          Int @unique
  creditLimit         Decimal
  accountStatus       String // 'current', 'overdue', 'suspended'
  totalOutstanding    Decimal
  lastPaymentDate     DateTime?
}
```

**Features:**
1. Customer view showing: invoices, payments, running balance
2. Account status indicator (current/overdue/suspended)
3. Prevent job creation if account suspended
4. Flag account as suspended if outstanding > limit or past due

### 5C - Payment Allocation

**Data Model:**
```prisma
model PaymentAllocation {
  id        Int
  paymentId Int
  payment   Payment @relation(...)
  invoiceId Int
  invoice   Invoice @relation(...)
  amount    Decimal
}
```

**Flow:**
1. Payment received
2. User allocates it to one or more invoices
3. Flexible: can allocate 100% to one, or split across many
4. Unallocated held as credit on account

### 5D - Reconciliation

**Query:**
- Date range filter
- Customer filter
- Shows: invoiced total, received total, outstanding, unreconciled payments
- Exportable to PDF/Excel

---

## Implementation Phases

### Phase 1: ✅ COMPLETE
- Bug 1 fixed: Invoiced jobs no longer reappear

### Phase 2: BUG 2 - Completed Jobs Appearing
**Timeline**: 1-2 hours
**Files**: 2 API route, 1 component update
**Blocking**: None

### Phase 2b: BUG 3 - Open Completed Job Cards
**Timeline**: 1 hour
**Files**: 1 component update
**Blocking**: None

### Phase 3: FEATURE 4 - Job Card Preview Modal
**Timeline**: 2-3 hours
**Files**: 1 new component, 1 API route, 1 component update
**Blocking**: Job details API endpoint

### Phase 4: FEATURE 5 - Full AR System
**Timeline**: 6-8 hours
**Files**: 
- Prisma schema (Payment, PaymentAllocation, CustomerAccount)
- Multiple API routes (payments, allocations, reconciliation)
- Multiple components (payment dialog, customer account view, reconciliation)
- PDF/Excel export utilities
**Blocking**: Database migration

---

## Architecture Pattern

Each phase follows the same three-layer approach:

```
1. Database Layer (Prisma schema)
   ↓
2. API Layer (routes)
   ↓
3. UI Layer (components)
```

This ensures:
- ✅ Data persists to database (not just client state)
- ✅ Queries use WHERE clauses to filter correctly
- ✅ Multiple users see consistent data
- ✅ Page refresh doesn't lose changes

---

## Summary Table

| Item | Status | Phase | Files | Hours |
|------|--------|-------|-------|-------|
| Bug 1: Invoiced jobs reappearing | ✅ DONE | 1 | 3 | 3 |
| Bug 2: Completed jobs not appearing | 📋 ANALYSIS | 2 | 2 | 1.5 |
| Bug 3: Can't open completed jobs | 📋 ANALYSIS | 2b | 1 | 1 |
| Feature 4: Job preview modal | 📋 ANALYSIS | 3 | 2 | 2.5 |
| Feature 5A: Payment receipting | 📋 ANALYSIS | 4 | 4 | 2 |
| Feature 5B: Credit management | 📋 ANALYSIS | 4 | 4 | 2 |
| Feature 5C: Payment allocation | 📋 ANALYSIS | 4 | 2 | 1.5 |
| Feature 5D: Reconciliation | 📋 ANALYSIS | 4 | 2 | 1.5 |
| **TOTAL** | | | **20** | **15.5** |

---

## Recommended Implementation Order

1. **Phase 2** (Bug 2): Persist job completion to database
   - Small, unblocks everything else
   - 30 min API route + 30 min component update

2. **Phase 2b** (Bug 3): Add read-only mode to job dialog
   - Complements Phase 2
   - 1 hour component update

3. **Phase 3** (Feature 4): Job card preview modal with clocking
   - Enables pre-invoice verification
   - Requires Job details API (new)

4. **Phase 4** (Feature 5): Full AR system
   - Largest feature
   - Can be broken into 4 sub-phases (5A, 5B, 5C, 5D)
   - Should be done sequentially: payments → credit → allocation → reconciliation
