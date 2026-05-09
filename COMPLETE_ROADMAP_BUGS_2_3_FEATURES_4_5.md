# Complete Roadmap: Bugs 2-3 & Features 4-5

## Executive Summary

Four interconnected issues/features for the AutoGP invoicing system:

| Item | Type | Status | Effort | Priority |
|------|------|--------|--------|----------|
| Bug 1: Invoiced jobs reappearing | Bug | ✅ FIXED | Done | Critical |
| Bug 2: Completed jobs not appearing in queue | Bug | 📋 READY | 1.5h | Critical |
| Bug 3: Can't open completed job cards | Bug | 📋 READY | 1h | High |
| Feature 4: Job card preview with clocking | Feature | 📋 READY | 2.5h | High |
| Feature 5A: Payment receipting | Feature | 📋 READY | 2h | High |
| Feature 5B: Credit customer management | Feature | 📋 READY | 2h | High |
| Feature 5C: Payment allocation | Feature | 📋 READY | 1.5h | Medium |
| Feature 5D: Reconciliation reporting | Feature | 📋 READY | 1.5h | Medium |
| **TOTAL** | | | **12h** | |

---

## Architecture Pattern Used Throughout

All phases follow this consistent three-layer approach:

```
Layer 1: Database (Prisma schema)
  ↓ Define data model with relations
Layer 2: API (NextJS routes)
  ↓ Persist data to database
Layer 3: UI (React components)
  ↓ Fetch from API, display to user
```

This ensures:
- ✅ Data persists to database (not just client state)
- ✅ Page refresh doesn't lose changes
- ✅ Multiple users see consistent data
- ✅ Proper filtering with WHERE clauses
- ✅ Single source of truth

---

## Detailed Implementation Roadmap

### PHASE 1: ✅ COMPLETE (Bug 1 Fixed)

**Status**: DONE - Invoiced jobs no longer reappear after refresh

**What was done:**
- Added `Invoice` model to Prisma
- Added `invoiceId` and `paymentStatus` fields to Job
- Created `/api/invoices` endpoints
- Created `/api/jobs/ready-for-invoicing` query
- Updated `CustomerInvoicing.tsx` to use APIs
- Database migration applied

**Key insight**: Database is now the single source of truth, not sample data.

---

### PHASE 2: Bug Fixes (1.5h total)

#### Phase 2a: Bug 2 - Completed Jobs Not Appearing (1h)

**Problem**: When jobs are marked "completed" in VehiclesInService, they update local state but never reach database. So `/api/jobs/ready-for-invoicing` returns nothing.

**Solution**: Persist job completion to database via new API route.

**Files:**
1. **Create**: `src/app/api/jobs/[id]/status/route.ts`
   - POST endpoint to mark job as 'completed'
   - Set actualCompletionDate to today
   
2. **Modify**: `src/components/VehiclesInService.tsx`
   - Update `handleCompletionReviewApprove()` to call API before updating state
   - Change from sync to async function
   - Add error handling with user feedback

**How to implement:**
1. Copy the API route code from PHASE_2_BUG_FIX_IMPLEMENTATION.md
2. Update VehiclesInService following the pattern shown
3. Test: Mark job complete → refresh → see job in invoicing queue

**Success**: Completed jobs appear in CustomerInvoicing immediately and persist on refresh.

---

#### Phase 2b: Bug 3 - Can't Open Completed Job Cards (0.5h)

**Problem**: Job cards can be opened but don't clearly indicate they're read-only, and edit buttons are still visible.

**Solution**: Add read-only mode with visual indicator and conditional button rendering.

**Files:**
1. **Modify**: `src/components/QuotationsJobs.tsx`
   - Add `isJobReadOnly` state check
   - Add "Read-Only" badge in dialog header
   - Add yellow warning banner
   - Hide "Add Parts", "Add Labour", "Save" buttons when read-only
   - Keep parts/labour visible but in read-only format

**How to implement:**
1. Follow the exact JSX changes in PHASE_2_BUG_FIX_IMPLEMENTATION.md
2. Test: Open completed job → verify read-only banner, no edit buttons
3. Open pending job → verify buttons visible

**Success**: Users understand completed jobs can't be edited.

---

### PHASE 3: Feature 4 - Job Card Preview Modal (2.5h)

**Problem**: User can't view job card details (parts, labour, clocking hours) from invoice screen before confirming payment.

**Solution**: Modal showing full job details including clocking records with hours comparison.

**Files:**
1. **Create**: `src/app/api/jobs/[id]/route.ts`
   - GET endpoint returning full job details
   - Includes items (parts & labour)
   - Includes clock entries from ClockEntry table
   - Calculates hours comparison (clocked vs quoted)
   - Warns if hours mismatch > 30 min

2. **Create**: `src/components/JobCardPreviewModal.tsx`
   - Modal showing:
     - Job header (number, customer, vehicle)
     - Parts table (part number, qty, unit price, total)
     - Labour table (description, quoted hours, rate, total)
     - Clocking section (technician, times, total hours)
     - Hours comparison with warning badge if mismatch
     - "Close & Return to Invoice" button

3. **Modify**: `src/components/CustomerInvoicing.tsx`
   - Add state for modal visibility and selected job
   - Add "View Job Card" button on invoice rows (pending and overdue tabs)
   - Import and render JobCardPreviewModal

**How to implement:**
1. Create API route - copy code from PHASE_3_JOB_CARD_PREVIEW_IMPLEMENTATION.md
2. Create modal component - all JSX provided
3. Update CustomerInvoicing - add import, state, button, modal
4. Test:
   - Navigate to invoicing
   - Click "View Card" on invoice
   - Modal opens showing all details
   - Hours mismatch warning appears if applicable
   - Close button returns to invoice
   - Can view another invoice's card

**Success**: Users can verify technician hours before confirming invoice.

---

### PHASE 4: Feature 5 - Full AR System (6.5h)

This is the largest phase, broken into 4 sub-phases.

#### Phase 4a: Payment Receipting (2h)

**New Databases Models:**
- `Payment` - payment record linked to invoice
- `PaymentAllocation` - flexible allocation (payment can split across multiple invoices)
- `CustomerAccount` - tracks credit limit, status, outstanding balance

```bash
npx prisma migrate dev --name add_payment_models
npx prisma generate
```

**Files:**
1. **Create**: `src/app/api/invoices/[id]/payments/route.ts`
   - POST to record payment
   - Creates Payment record
   - Creates PaymentAllocation (full to this invoice)
   - Updates Invoice.status (paid/partially-paid/pending)
   - Updates CustomerAccount.totalOutstanding
   - Generates unique receiptNumber
   - Returns payment + receiptNumber

2. **Create**: `src/components/PaymentRecordingDialog.tsx`
   - Dialog with fields: date, amount, method, reference, notes
   - Shows invoice summary
   - Shows outstanding balance after payment
   - On success: shows receipt number
   - Download button for receipt (stub - implement later)

3. **Modify**: `src/components/CustomerInvoicing.tsx`
   - Import PaymentRecordingDialog
   - Add state for dialog visibility
   - Change "Record Payment" button to open dialog
   - Add callback to refresh invoices after payment
   - Render dialog component

**How to implement:**
1. Update Prisma schema with 3 new models
2. Run migration
3. Create API route - copy code from PHASE_4_AR_SYSTEM_IMPLEMENTATION.md
4. Create dialog component - all code provided
5. Update CustomerInvoicing - import, state, callbacks, modal
6. Test:
   - Navigate to invoicing
   - Click "Record Payment" on pending invoice
   - Enter amount, method, date
   - Verify:
     - Payment created in database
     - Invoice status updated
     - Receipt number shown
     - Dialog closes on "Done"

**Success**: Payments recorded with receipts generated.

---

#### Phase 4b: Credit Customer Management (2h)

**Files:**
1. **Create**: `src/app/api/customers/[id]/account/route.ts`
   - GET: Return customer account + all invoices with balance details
   - PUT: Update credit limit
   - Calculate account status (current/overdue/suspended)
   - Auto-determine status based on invoice due dates

2. **Create**: `src/components/accounting/CustomerCurrentAccount.tsx`
   - KPI cards: Status badge, Credit Limit, Outstanding, Available Credit
   - Suspension warning if account is suspended
   - Table of invoices showing: number, dates, amounts, status
   - For use in CRM customer detail view

3. **Modify**: Job creation flow
   - Check customer account status before creating job
   - If suspended, show warning and prevent job creation

**How to implement:**
1. Create API routes - copy code from Phase 4 doc
2. Create component - shows account details
3. Add guard to job creation
4. Test:
   - Navigate to customer account view
   - Verify account status displays
   - Create invoice, don't pay it
   - Mark invoice as overdue (60+ days)
   - Account status should change to "suspended"
   - Try to create job - should be blocked

**Success**: Credit limits enforced, risky customers prevented from accruing more debt.

---

#### Phase 4c: Payment Allocation (1.5h)

**Feature**: When payment received, allocate to one or more invoices.

**Example**:
- Payment of 50,000 AOA received
- Invoice A: 40,000 (allocate 40,000 → fully paid)
- Invoice B: 15,000 (allocate 10,000 → partially paid)
- Remaining: 0 (fully allocated)

**Files:**
1. **Create**: `src/app/api/payments/[id]/allocate/route.ts`
   - POST with array of allocations: [{invoiceId, amount}, ...]
   - Validates total allocated = payment amount
   - Creates PaymentAllocation records
   - Updates Invoice statuses

2. **Create**: `src/components/PaymentAllocationDialog.tsx`
   - Shows payment amount
   - Shows list of outstanding invoices
   - User inputs allocation amount for each
   - Prevents over-allocating
   - Shows unallocated balance

3. **Modify**: `src/components/accounting/CustomerCurrentAccount.tsx`
   - Add button to allocate unallocated payments
   - Show "Unallocated" badge on account view

**How to implement:**
1. Create API route for allocation
2. Create allocation dialog
3. Add button to customer account view
4. Test:
   - Receive payment
   - Don't fully allocate
   - Customer account shows unallocated amount
   - Click "Allocate Payment"
   - Dialog opens
   - Distribute across invoices
   - Verify invoices updated

**Success**: Flexible payment handling for credit customers.

---

#### Phase 4d: Reconciliation Reporting (1.5h)

**Feature**: Monthly AR reports showing invoiced, paid, outstanding, overdue.

**Files:**
1. **Create**: `src/app/api/reconciliation/route.ts`
   - Query with filters: dateFrom, dateTo, customerId
   - Return:
     - Summary: total_invoiced, total_paid, total_outstanding
     - Unreconciled payments (not fully allocated)
     - Overdue invoices (> 30 days)
     - By customer breakdown

2. **Create**: `src/components/accounting/ReconciliationView.tsx`
   - Filter inputs: date range, customer dropdown
   - Summary cards
   - Overdue invoices table
   - Unreconciled payments table
   - Export to PDF and Excel buttons

3. **Create**: `src/lib/reconciliation-export.ts`
   - PDF export with formatting
   - Excel export with multiple sheets
   - Include summary, details, by-customer breakdown

**How to implement:**
1. Create API route
2. Create component with filters
3. Create export utilities
4. Test:
   - Navigate to reconciliation
   - Select date range
   - View summary
   - Filter by customer
   - Export to PDF/Excel

**Success**: Management has visibility into AR status.

---

## Implementation Sequence

**Recommended order** (critical path first):

1. **Day 1 Morning**: Phase 2 (Bug fixes)
   - 2 hours, unblocks everything
   - Small, high-value fixes
   - No dependencies

2. **Day 1 Afternoon**: Phase 3 (Job card preview)
   - 2.5 hours
   - Requires Phase 2 complete (jobs in database)
   - Essential for pre-invoice verification

3. **Day 2 Morning**: Phase 4a (Payment receipting)
   - 2 hours
   - Database migration + API + dialog
   - Core AR functionality

4. **Day 2 Afternoon**: Phase 4b (Credit management)
   - 2 hours
   - Requires Phase 4a (Payment model)
   - Account status enforcement

5. **Day 3 Morning**: Phase 4c (Payment allocation)
   - 1.5 hours
   - Requires Phase 4a
   - Flexible credit workflows

6. **Day 3 Afternoon**: Phase 4d (Reconciliation)
   - 1.5 hours
   - Optional but valuable
   - Reporting/insights

**Total**: ~12 hours of focused implementation

---

## Testing Strategy

### Phase 2 Testing (Bug Fixes)
- [ ] Complete job in VehiclesInService
- [ ] Refresh page
- [ ] Job appears in CustomerInvoicing queue
- [ ] Job card opens with read-only indicator
- [ ] Edit buttons hidden for completed job

### Phase 3 Testing (Job Preview)
- [ ] Click "View Card" on invoice
- [ ] Modal opens showing job details
- [ ] Parts table displays correctly
- [ ] Labour table displays correctly
- [ ] Clocking records show with times
- [ ] Hours comparison shows
- [ ] Warning appears if mismatch > 30 min
- [ ] Close button returns to invoice

### Phase 4a Testing (Payments)
- [ ] Click "Record Payment" on invoice
- [ ] Dialog opens with invoice summary
- [ ] Enter payment details
- [ ] Receipt number generated
- [ ] Invoice status updated to paid/partially-paid
- [ ] Customer account balance updated

### Phase 4b Testing (Credit)
- [ ] View customer account
- [ ] Credit limit displayed
- [ ] Account status correct
- [ ] All invoices listed with balance
- [ ] Available credit calculated correctly
- [ ] Mark account suspended
- [ ] Try to create job → blocked with warning

### Phase 4c Testing (Allocation)
- [ ] Record payment
- [ ] Don't fully allocate
- [ ] Account shows unallocated amount
- [ ] Click allocate button
- [ ] Distribute across multiple invoices
- [ ] Verify each invoice status updated

### Phase 4d Testing (Reconciliation)
- [ ] Navigate to reconciliation view
- [ ] Select date range
- [ ] Summary totals correct
- [ ] Overdue invoices listed
- [ ] Unreconciled payments shown
- [ ] Export to PDF works
- [ ] Export to Excel works

---

## Critical Checklist

Before each phase:
- [ ] All code from documentation copied
- [ ] File paths correct
- [ ] Imports included
- [ ] No typos

After each phase:
- [ ] Type check: `npm run lint`
- [ ] No TypeScript errors
- [ ] Dev server runs
- [ ] API endpoints respond
- [ ] Components render
- [ ] Manual testing complete
- [ ] No console errors

---

## Risk Mitigation

**Common issues and solutions:**

1. **Database migration fails**
   - Ensure PostgreSQL running
   - Check DATABASE_URL in .env.local
   - Rollback: `npx prisma migrate resolve --rolled-back add_payment_models`

2. **API route not found (404)**
   - Verify file in `src/app/api/` directory
   - Check route filename and structure
   - Restart dev server

3. **Component import errors**
   - Verify all imports relative to `@/*` alias
   - Check component exports

4. **Type errors in API**
   - Regenerate Prisma: `npx prisma generate`
   - Clear `.next` folder: `rm -rf .next`
   - Restart dev server

---

## Success Definition

**Phase 2**: ✅
- Completed jobs appear in invoicing queue
- Job cards show read-only indicator
- Users cannot edit completed jobs

**Phase 3**: ✅
- Technician hours verified before invoice
- Hours mismatch warnings clear
- Job card accessible from invoice screen

**Phase 4**: ✅
- Payments recorded with receipts
- Credit accounts managed
- Suspended accounts blocked from jobs
- Payments allocated flexibly
- AR reconciliation reported

---

## Documentation Provided

1. `BUGS_2_3_AND_FEATURES_4_5_ANALYSIS.md` - Initial analysis
2. `PHASE_2_BUG_FIX_IMPLEMENTATION.md` - Detailed code for bugs 2 & 3
3. `PHASE_3_JOB_CARD_PREVIEW_IMPLEMENTATION.md` - Detailed code for feature 4
4. `PHASE_4_AR_SYSTEM_IMPLEMENTATION.md` - Detailed code for feature 5A & 5B
5. `COMPLETE_ROADMAP_BUGS_2_3_FEATURES_4_5.md` - This document

---

## Next Steps

1. Review all documentation
2. Clarify any questions
3. Start Phase 2 implementation
4. Follow sequence: 2 → 3 → 4a → 4b → 4c → 4d

---

## Questions?

For each phase, all code is provided with:
- Complete file contents
- Exact code changes
- Testing instructions
- Success criteria

Start with Phase 2 - it's the quickest win and unblocks everything else.
