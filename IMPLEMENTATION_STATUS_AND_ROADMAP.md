# AutoGP: Implementation Status & Roadmap
## Bugs 1-4, Features 5-6: Complete Workflow

---

## CURRENT STATUS

### ✅ COMPLETED

1. **Status Constants File** - `src/constants/jobCardStatuses.ts`
   - JobCardStatus enum defined
   - Status-to-page mapping implemented
   - Transition validation logic added
   - Ready for use across all components

2. **BUG 1: Mileage Field** - FIXED
   - Walk-Around inspection shows mileage as read-only
   - Pre-populates from vehicle.currentMileage
   - No duplicate entry path

3. **BUG 2: Technician/Service Advisor** - FIXED
   - Post-Inspection modal shows as read-only badges
   - Values carried forward from appointment assignment

4. **Schema Extensions** (Prisma)
   - JobCardStatus enum added
   - Job model updated with cardStatus field
   - Invoice, Payment, PaymentAllocation models enhanced
   - CustomerAccount model extended
   - Decimal type applied to monetary fields

### ⚠️ IN PROGRESS / BLOCKED

**Blocker: Prisma Migration**
- Schema changes require database migration
- Interactive migration blocked in non-interactive environment
- Solution: Need to either:
  1. Run migration manually in interactive environment
  2. Use `prisma migrate deploy` with pre-created migration
  3. Reset database and re-seed

**Prisma Decimal Type Issues**
- New Decimal fields cause TypeScript errors in existing API routes
- Affected files:
  - `src/app/api/customers/[id]/account/route.ts`
  - `src/app/api/invoices/[id]/payments/route.ts`
  - `src/app/api/invoices/route.ts`
- Fix required: Convert Decimal to number for calculations, then back to Decimal for storage

### ❌ NOT STARTED

**BUG 3: Walk-Around Queue Filtering**
- Requires: GET endpoint to filter jobs by `cardStatus = AWAITING_PRE_INSPECTION`
- Requires: Status update endpoint to transition to `PRE_INSPECTION_COMPLETE`
- Requires: Page revalidation after update

**BUG 4: Post-Implementation Re-asking** - Already Fixed in code, but needs BUG 3 fixes

**FEATURE 5A: Close Job & Invoice**
- Requires: GET /api/job-cards/[id] endpoint
- Requires: POST /api/job-cards/[id]/invoice endpoint
- Requires: New page `CompletedJobsQueue.tsx`

**FEATURE 5B: Pending Payment Queue**
- Requires: GET /api/invoices/pending endpoint
- Requires: New page `PendingPaymentQueue.tsx`
- Requires: Payment dialog integration

**FEATURE 6C-6E: Payment Allocation, Reconciliation, Statement Download**
- Requires: Multiple new components and pages
- Requires: PDF generation utilities
- Requires: Complex data aggregation queries

---

## IMPLEMENTATION ROADMAP

### PHASE 1: Resolve Blocker (Database Migration)

**Action Items:**
1. Manually apply pending schema changes to database OR
2. Reset development database and re-seed with sample data
3. Run `npx prisma generate` to regenerate client

**Files:** `prisma/schema.prisma` (ready), migration folder (pending)

---

### PHASE 2: Fix Decimal Type Errors (1-2 hours)

**Problem:**
Prisma's Decimal type cannot use arithmetic operators directly. Must convert to number.

**Solution Pattern:**
```typescript
// Before
const totalPaid = inv.allocations.reduce((sum, alloc) => sum + alloc.amount, 0);

// After
const totalPaid = inv.allocations.reduce(
  (sum, alloc) => sum + Number(alloc.amount), 
  0
);

// When storing
amount: new Decimal(totalPaid.toFixed(2))
```

**Files to Fix:**
1. `src/app/api/customers/[id]/account/route.ts` - Lines 39, 40, 58, 71, 88, 90
2. `src/app/api/invoices/[id]/payments/route.ts` - Lines 68, 88, 121, 122
3. `src/app/api/invoices/route.ts` - Lines 33 (rename amount → subtotal)
4. Any other files that use monetary field arithmetic

---

### PHASE 3: BUG 3 - Walk-Around Queue Filtering (2-3 hours)

**Create File:**
`src/app/api/job-cards/walk-around/route.ts`

```typescript
export async function GET(req: Request) {
  const prisma = createPrisma();
  const jobs = await prisma.job.findMany({
    where: { cardStatus: 'AWAITING_PRE_INSPECTION' },
    include: { invoice: true },
    orderBy: { startDate: 'desc' }
  });
  return NextResponse.json(jobs);
}
```

**Create File:**
`src/app/api/job-cards/[id]/status/route.ts` (extend existing)

```typescript
export async function POST(req: Request, { params }: any) {
  const { newStatus } = await req.json();
  const prisma = createPrisma();
  
  const job = await prisma.$transaction(async (tx) => {
    return await tx.job.update({
      where: { id: parseInt(params.id) },
      data: { cardStatus: newStatus }
    });
  });
  
  revalidatePath('/inspection/walk-around');
  return NextResponse.json(job);
}
```

**Update Component:**
`src/components/WalkAroundInspection.tsx` - After inspection submission:
- Call API to update job status to `PRE_INSPECTION_COMPLETE`
- Trigger revalidation

---

### PHASE 4: FEATURE 5A - Invoice Generation (3-4 hours)

**Create File:**
`src/app/api/job-cards/[id]/invoice/route.ts`

```typescript
export async function POST(req: Request, { params }: any) {
  const prisma = createPrisma();
  
  const invoice = await prisma.$transaction(async (tx) => {
    const job = await tx.job.findUnique({
      where: { id: parseInt(params.id) }
    });
    
    // Generate invoice from job
    const inv = await tx.invoice.create({
      data: {
        invoiceNumber: generateInvoiceNumber(),
        jobId: job.id,
        customerId: job.customerId,
        customerName: job.customerName,
        jobNumber: job.jobNumber,
        vehicleReg: job.vehiclePlate,
        subtotal: job.subtotal,
        taxAmount: job.vatAmount,
        total: job.total,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });
    
    // Update job status
    await tx.job.update({
      where: { id: job.id },
      data: { cardStatus: 'INVOICED' }
    });
    
    return inv;
  });
  
  revalidatePath('/invoicing/pending-payment');
  return NextResponse.json(invoice);
}
```

**Create Component:**
`src/components/CompletedJobsQueue.tsx`
- Query: jobs where `cardStatus = COMPLETED`
- Action: "Close Job & Invoice" button

---

### PHASE 5: FEATURE 5B - Pending Payment Queue (2-3 hours)

**Create File:**
`src/app/api/invoices/pending/route.ts`

```typescript
export async function GET(req: Request) {
  const prisma = createPrisma();
  const invoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['UNPAID', 'PARTIALLY_PAID'] }
    },
    include: {
      job: true,
      payments: true,
      allocations: true
    },
    orderBy: { dateIssued: 'desc' }
  });
  return NextResponse.json(invoices);
}
```

**Create Component:**
`src/components/PendingPaymentQueue.tsx`
- Display invoices with filters (customer, status, date range)
- "Record Payment" button for each invoice
- Calculate days outstanding

---

### PHASE 6: FEATURE 6C - Payment Allocation (2-3 hours)

**Create Component:**
`src/components/PaymentAllocationDialog.tsx`
- Modal to allocate payment across multiple invoices
- Track unallocated amounts
- Auto-allocation option

**Update:**
`src/app/api/invoices/[id]/payments/route.ts`
- Add jobId to PaymentAllocation records
- Support split allocation

---

### PHASE 7: FEATURE 6D - Reconciliation Report (3-4 hours)

**Create File:**
`src/app/api/invoicing/reconciliation/route.ts`

**Create Component:**
`src/components/ReconciliationReport.tsx`
- Date range, customer, payment method filters
- Summary stats (total invoiced, received, outstanding)
- Unreconciled payment list
- Overdue invoice aging
- PDF/Excel export

---

### PHASE 8: FEATURE 6E - Customer Statement Download (3-4 hours)

**Create Component:**
`src/components/CustomerStatementDialog.tsx`
- Period selector
- PDF generation with:
  - Customer details and branding
  - Itemised invoices and payments
  - Running balance
  - Ageing analysis
- Email distribution option

---

## QUICK START - UNBLOCKING PHASE 1

To unblock further development:

**Option A (Recommended): Reset Database**
```bash
# Drop and recreate database
psql -U postgres -d postgres -c "DROP DATABASE autogp_db;"
psql -U postgres -d postgres -c "CREATE DATABASE autogp_db;"

# Apply all migrations
npx prisma migrate dev

# Run seed script if available
node prisma/seed.ts
```

**Option B: Manual Migration**
1. Create migration file manually
2. Add SQL to handle Decimal conversions:
   ```sql
   ALTER TABLE "Job" ADD COLUMN "cardStatus" TEXT DEFAULT 'CHECKED_IN';
   ALTER TABLE "Job" ALTER COLUMN "subtotal" TYPE NUMERIC(65,30);
   -- ... (continue for all changed columns)
   ```
3. Run `npx prisma migrate deploy`

---

## ESTIMATED TOTAL EFFORT

| Phase | Task | Hours | Priority |
|-------|------|-------|----------|
| 1 | Resolve DB Migration | 1-2 | CRITICAL |
| 2 | Fix Decimal Errors | 1-2 | CRITICAL |
| 3 | BUG 3 - Walk-Around Queue | 2-3 | HIGH |
| 4 | FEATURE 5A - Invoice Gen | 3-4 | HIGH |
| 5 | FEATURE 5B - Payment Queue | 2-3 | HIGH |
| 6 | FEATURE 6C - Allocation | 2-3 | MEDIUM |
| 7 | FEATURE 6D - Reconciliation | 3-4 | MEDIUM |
| 8 | FEATURE 6E - Statement PDF | 3-4 | MEDIUM |
| | **TOTAL** | **17-25 hours** | |

---

## NEXT STEPS

1. **Immediately:** Resolve Phase 1 database migration blocker
2. **Then:** Fix Phase 2 Decimal type errors across API routes
3. **Then:** Implement Phase 3-5 (critical workflow bugs & features)
4. **Finally:** Implement Phase 6-8 (advanced AR & reporting features)

All code templates, API patterns, and component structures are documented above and ready to implement.

