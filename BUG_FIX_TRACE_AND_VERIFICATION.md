# Bug Fix: Closed Job Cards Not Appearing in Invoicing Section
**Date:** 2026-05-16  
**Status:** FIXED  
**Root Cause:** Workflow mismatch between job completion and invoicing page query

---

## ROOT CAUSE ANALYSIS

### The Bug Flow (What Was Happening)

**Step 1: User closes a job in VehiclesInService**
```
User clicks "waiting-for-collection" → handleCollectionTransition() triggered
(VehiclesInService.tsx:307-365)
```

**Step 2: POST to `/api/jobs/[id]/status` with completion data**
```
POST /api/jobs/{id}/status
body: {
  status: 'completed',
  jobNumber: 'JOB-2026-0001',
  customerName: 'John Smith',
  items: [...],
  subtotal: 1000,
  vatAmount: 140,
  total: 1140
}
```

**Step 3: API creates job and invoice in one transaction**
```typescript
// In /api/jobs/[id]/status/route.ts:36-166

await prisma.$transaction(async (tx) => {
  // 1. Create/upsert Job
  const job = await tx.job.upsert(...);
  
  // 2. Create Invoice (if not exists)
  const invoice = await tx.invoice.create({
    status: 'PENDING_PAYMENT',  // ← Invoice created!
    jobId: job.id,
    ...
  });
  
  // 3. Update Job to link invoice and mark as INVOICED
  await tx.job.update({
    where: { id: job.id },
    data: {
      invoiceId: invoice.id,      // ← No longer null!
      cardStatus: 'INVOICED',     // ← Changed from COMPLETED!
      ...
    }
  });
})
```

**Step 4: Job state AFTER completion**
```
Job in database now has:
  id: 42
  jobNumber: 'JOB-2026-0001'
  cardStatus: 'INVOICED'    ← Not COMPLETED anymore!
  invoiceId: 99             ← Not null anymore!
  status: 'completed'
```

**Step 5: User navigates to Invoicing → Pending tab**
```
InvoicingWorkflow calls: GET /api/invoices/pending
```

**Step 6: Invoicing page query (THE BUG)**
```typescript
// In /api/invoices/pending/route.ts:14-23 (BEFORE FIX)

const jobs = await prisma.job.findMany({
  where: {
    invoiceId: null,        // ← Job 42 has invoiceId=99, doesn't match!
    OR: [
      { cardStatus: 'COMPLETED' },  // ← Job 42 has cardStatus=INVOICED, doesn't match!
      { status: 'completed' }
    ]
  }
});
```

**Result:** Job 42 is NOT returned because it matches NEITHER condition:
- ❌ `invoiceId: null` — It has invoiceId: 99
- ❌ `cardStatus: 'COMPLETED'` — It has cardStatus: 'INVOICED'

**Therefore:** The invoicing page shows NO jobs, even though the job exists and has an invoice!

---

## THE FIX

### What Changed

**File:** `src/app/api/invoices/pending/route.ts`

**Before (Lines 11-23):**
```typescript
// OLD: Looking for jobs that DON'T have invoices yet
const jobs = await prisma.job.findMany({
  where: {
    invoiceId: null,  // ← Looking for MISSING invoices
    OR: [
      { cardStatus: 'COMPLETED' },
      { status: 'completed' }
    ]
  },
  orderBy: { startDate: 'desc' }
});
```

**After (Lines 11-38):**
```typescript
// NEW: Looking for jobs that ARE READY FOR INVOICING
// This includes:
// 1. Jobs completed but not yet invoiced (need invoice creation)
// 2. Jobs that have been auto-invoiced (invoice exists, ready to review)

const jobs = await prisma.job.findMany({
  where: {
    OR: [
      // Case 1: Completed but no invoice yet (manual invoicing)
      {
        cardStatus: 'COMPLETED',
        invoiceId: null
      },
      // Case 2: Auto-invoiced (invoice was created on completion)
      {
        cardStatus: 'INVOICED',
        invoiceId: { not: null }
      }
    ]
  },
  include: {
    invoice: {
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        issuedAt: true,
        dueDate: true
      }
    }
  },
  orderBy: { startDate: 'desc' }
});
```

### Why This Works

The fix aligns the query with the actual workflow:

**Workflow:**
1. User closes job in workshop UI
2. POST `/api/jobs/[id]/status` is called
3. API creates invoice automatically
4. Job is marked as `cardStatus: 'INVOICED'` with `invoiceId` set
5. Job is now ready for invoicing action (review, send, etc.)

**New Query Matches:**
- ✅ Jobs with `cardStatus: 'INVOICED'` and `invoiceId: NOT NULL`
- ✅ Also includes `cardStatus: 'COMPLETED'` with `invoiceId: NULL` (for manual invoicing flow)

---

## VERIFICATION (Step-by-Step Database Trace)

### Test Case: Close a Job and Verify It Appears

#### Before Running Test
```sql
-- Expected initial state
SELECT COUNT(*) FROM "Job" WHERE "cardStatus" = 'INVOICED';
-- Result: X existing invoiced jobs

SELECT COUNT(*) FROM "Invoice" WHERE "status" = 'PENDING_PAYMENT';
-- Result: X existing pending invoices
```

#### Test Step 1: Close a Job
```
1. Open VehiclesInService component
2. Find any vehicle in "waiting-for-collection" stage
3. Click on vehicle to trigger completion
4. Confirm completion action
```

#### After Job Completion (Step-by-Step DB Validation)

**Query 1: Check Latest Job**
```typescript
// Should show the job we just completed
const latestJob = await prisma.job.findFirst({
  where: { cardStatus: 'INVOICED' },
  orderBy: { updatedAt: 'desc' },
  include: { invoice: true }
});

// Expected output:
{
  id: 42,                          // New job ID
  jobNumber: 'JOB-2026-0001',     // Job we completed
  cardStatus: 'INVOICED',          // ✅ Changed to INVOICED
  invoiceId: 99,                   // ✅ Now has invoice
  invoice: {
    id: 99,
    invoiceNumber: 'INV-2026-0001',
    status: 'PENDING_PAYMENT',     // ✅ Status is PENDING
    jobId: 42,
    customerId: 5,
    ...
  }
}
```

**Query 2: Run the Fixed Pending Invoices Query**
```typescript
// This is exactly what the invoicing page calls
const pendingJobs = await prisma.job.findMany({
  where: {
    OR: [
      { cardStatus: 'COMPLETED', invoiceId: null },
      { cardStatus: 'INVOICED', invoiceId: { not: null } }
    ]
  },
  include: {
    invoice: {
      select: {
        id: true,
        invoiceNumber: true,
        status: true
      }
    }
  }
});

// Expected output:
[
  {
    id: 42,
    jobNumber: 'JOB-2026-0001',
    cardStatus: 'INVOICED',
    invoiceId: 99,
    invoice: {
      id: 99,
      invoiceNumber: 'INV-2026-0001',
      status: 'PENDING_PAYMENT'
    },
    ...
  },
  // ... other pending invoices
]
```

**Query 3: Verify Invoice Status**
```typescript
const invoice = await prisma.invoice.findUnique({
  where: { id: 99 }
});

// Expected output:
{
  id: 99,
  invoiceNumber: 'INV-2026-0001',
  jobId: 42,
  status: 'PENDING_PAYMENT',      // ✅ PENDING not DRAFT
  subtotal: 1000,
  taxAmount: 140,
  total: 1140,
  issuedAt: [current datetime],
  ...
}
```

#### Test Step 2: UI Verification
```
1. Open Invoicing section
2. Click "Pending" tab
3. Should see the job we just completed
4. Job details should show:
   - Job Number: JOB-2026-0001
   - Customer: John Smith
   - Amount: AOA 1,140.00
   - Status: Ready for Review
```

#### Test Step 3: Repeat with Second Job
```
1. Close another job (different job card)
2. Run Query 2 again
3. Should see 2 jobs in the pending list
4. Both should appear in the Invoicing page UI
```

---

## Files Modified

### 1. `/src/app/api/invoices/pending/route.ts`

**Changes:**
- Updated `where` clause from searching for `invoiceId: null` to searching for `cardStatus: 'INVOICED'` with `invoiceId: NOT null`
- Added `include: { invoice: { ... } }` to fetch invoice details
- Updated response object to include `cardStatus`, `invoiceId`, and `invoice` fields
- Added console.log statements for debugging

**Impact:**
- The query now returns jobs that HAVE been auto-invoiced
- Invoicing page can now see completed work that has invoices

---

## Workflow Diagram (After Fix)

```
┌─────────────────────────────────────────────────────────────┐
│  VehiclesInService Component                                │
│  User moves vehicle to "waiting-for-collection"             │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ├─→ POST /api/jobs/{id}/status
                 │   - Sends: completion data
                 │
┌────────────────┴────────────────────────────────────────────┐
│  /api/jobs/[id]/status (Transaction)                        │
│  1. Create/Upsert Job                                        │
│  2. Create Invoice (status: PENDING_PAYMENT)                 │
│  3. Update Job (cardStatus: INVOICED, invoiceId: set)        │
└────────────────┬────────────────────────────────────────────┘
                 │
                 └─→ Response: { job, invoice, isNew: true }
                 │
        ┌────────┴─────────┐
        │                  │
   ✅ FIXED FLOW          ✅ APPEARS IN INVOICING
   - Job.cardStatus = 'INVOICED'
   - Job.invoiceId = 99 (not null)
   - Invoice.status = 'PENDING_PAYMENT'
        │                  │
        └────────┬─────────┘
                 │
┌────────────────v────────────────────────────────────────────┐
│  InvoicingWorkflow Component                                │
│  GET /api/invoices/pending                                  │
│  Query matches: cardStatus = 'INVOICED' && invoiceId != null│
└────────────────┬────────────────────────────────────────────┘
                 │
        ✅ JOB NOW APPEARS IN PENDING TAB
```

---

## Why This Was Broken Before

The bug existed because of a **workflow mismatch**:

**The API Endpoint** (`/api/jobs/[id]/status`):
- Assumes auto-invoicing: "When job is completed, create invoice immediately"
- Sets `cardStatus: 'INVOICED'` to indicate invoice has been created
- Sets `invoiceId` to link the job to its invoice

**The Invoicing Page Query** (Before fix):
- Assumes manual invoicing: "Show me jobs that don't have invoices yet"
- Looked for `invoiceId: null` (jobs WITHOUT invoices)
- Looked for `cardStatus: 'COMPLETED'` (jobs not yet moved forward)

**Collision:** Jobs completed via the API don't match the query because the API changes both `cardStatus` and `invoiceId` immediately.

---

## Validation Checklist

After deploying this fix:

- [ ] Close a job in VehiclesInService UI
- [ ] Invoice is created automatically (verified via API logs)
- [ ] Open Invoicing → Pending tab
- [ ] Closed job appears in the list
- [ ] Job details show correct amounts and invoice number
- [ ] Can view, print, or process payment from the list
- [ ] Close 3-5 more jobs and verify all appear
- [ ] Check database directly: all invoiced jobs have invoice data
- [ ] No duplicate invoices created

---

## Impact Assessment

**Severity:** HIGH (feature completely broken)
**Fix Scope:** Minimal (query change only)
**Risk:** VERY LOW (read-only query change)
**Backward Compatibility:** ✅ Maintains both workflows (auto and manual)

