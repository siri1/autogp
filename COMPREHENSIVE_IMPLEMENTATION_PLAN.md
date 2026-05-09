# AutoGP: Comprehensive Implementation Plan
## Bugs 1-4, Features 5-6: Complete Workflow & Financial System

---

## PHASE 1: Status Progression & Constants

### Create Status Constants File
**File:** `src/constants/jobCardStatuses.ts`

```typescript
export enum JobCardStatus {
  CHECKED_IN = 'CHECKED_IN',
  AWAITING_PRE_INSPECTION = 'AWAITING_PRE_INSPECTION',
  PRE_INSPECTION_COMPLETE = 'PRE_INSPECTION_COMPLETE',
  QUOTATION_RAISED = 'QUOTATION_RAISED',
  AWAITING_APPROVAL = 'AWAITING_APPROVAL',
  APPROVED = 'APPROVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  INVOICED = 'INVOICED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
}

export const JOB_CARD_STATUS_PAGES = {
  [JobCardStatus.CHECKED_IN]: 'check-in',
  [JobCardStatus.AWAITING_PRE_INSPECTION]: 'walk-around',
  [JobCardStatus.PRE_INSPECTION_COMPLETE]: 'pre-inspection',
  [JobCardStatus.QUOTATION_RAISED]: 'quotations',
  [JobCardStatus.AWAITING_APPROVAL]: 'quotations',
  [JobCardStatus.APPROVED]: 'jobs/approved',
  [JobCardStatus.IN_PROGRESS]: 'jobs/progress',
  [JobCardStatus.COMPLETED]: 'jobs/completed',
  [JobCardStatus.INVOICED]: 'invoicing/pending-payment',
  [JobCardStatus.PARTIALLY_PAID]: 'invoicing/pending-payment',
  [JobCardStatus.PAID]: 'invoicing/payment-history',
};

export function getPageForStatus(status: JobCardStatus): string {
  return JOB_CARD_STATUS_PAGES[status] || 'unknown';
}
```

---

## PHASE 2: Prisma Schema Extensions

### Update JobCard Model
Replace generic `status: String` with `JobCardStatus` enum:

```prisma
enum JobCardStatus {
  CHECKED_IN
  AWAITING_PRE_INSPECTION
  PRE_INSPECTION_COMPLETE
  QUOTATION_RAISED
  AWAITING_APPROVAL
  APPROVED
  IN_PROGRESS
  COMPLETED
  INVOICED
  PARTIALLY_PAID
  PAID
}

model JobCard {
  id                      Int               @id @default(autoincrement())
  jobNumber               String            @unique
  quotationId             Int?
  quotationNumber         String?
  customerId              Int
  customerName            String
  vehicleMake             String
  vehicleModel            String
  vehiclePlate            String
  startDate               String
  estimatedCompletionDate String
  actualCompletionDate    String?
  
  // Status tracking
  cardStatus              JobCardStatus     @default(CHECKED_IN)
  
  // Assignment
  assignedTechnicianId    Int?
  assignedTechnicianName  String?
  serviceAdvisorId        Int?
  serviceAdvisorName      String?
  
  // Job Details
  items                   Json              @default("[]")
  subtotal                Decimal           @default(0)
  vatAmount               Decimal           @default(0)
  total                   Decimal           @default(0)
  notes                   String?
  mileageAtEntry          Int               @default(0)
  
  // Relations
  invoice                 Invoice?
  payments                Payment[]
  allocations             PaymentAllocation[]
  
  createdAt               DateTime          @default(now())
  updatedAt               DateTime          @updatedAt
}
```

### Update Invoice Model
```prisma
model Invoice {
  id              Int       @id @default(autoincrement())
  invoiceNumber   String    @unique
  jobCardId       Int       @unique
  jobCard         JobCard   @relation(fields: [jobCardId], references: [id])
  customerId      Int
  customerName    String
  vehicleReg      String
  subtotal        Decimal   @default(0)
  taxAmount       Decimal   @default(0)
  total           Decimal   @default(0)
  status          String    @default("UNPAID")  // UNPAID, PARTIALLY_PAID, PAID
  dateIssued      DateTime  @default(now())
  dueDate         DateTime
  notes           String?
  
  payments        Payment[]
  allocations     PaymentAllocation[]
  
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### Update Payment Model
```prisma
model Payment {
  id              Int       @id @default(autoincrement())
  paymentNumber   String    @unique
  invoiceId       Int
  invoice         Invoice   @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  customerId      Int
  amount          Decimal   @default(0)
  paymentDate     DateTime
  method          String    // Cash, BankTransfer, Cheque, MobileMoney
  reference       String?
  receiptNumber   String    @unique
  notes           String?
  
  allocations     PaymentAllocation[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### Add PaymentAllocation Model
```prisma
model PaymentAllocation {
  id              Int       @id @default(autoincrement())
  paymentId       Int
  payment         Payment   @relation(fields: [paymentId], references: [id], onDelete: Cascade)
  invoiceId       Int
  invoice         Invoice   @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  jobCardId       Int
  jobCard         JobCard   @relation(fields: [jobCardId], references: [id])
  amount          Decimal   @default(0)
  createdAt       DateTime  @default(now())
  
  @@unique([paymentId, invoiceId])
}
```

### Extend CustomerAccount Model
```prisma
model CustomerAccount {
  id                      Int       @id @default(autoincrement())
  customerId              Int       @unique
  creditLimit             Decimal   @default(0)
  accountStatus           String    @default("CURRENT")  // CURRENT, OVERDUE, SUSPENDED
  totalOutstanding        Decimal   @default(0)
  unallocatedCredit       Decimal   @default(0)
  lastPaymentDate         DateTime?
  
  createdAt               DateTime  @default(now())
  updatedAt               DateTime  @updatedAt
}
```

### Migration Command
```bash
npx prisma migrate dev --name comprehensive_workflow_update
```

---

## PHASE 3: Bug & Feature Implementation

### BUG 1: Walk-Around Mileage ✅ DONE
- Status: Completed in previous phase
- Mileage now read-only, pre-populated from vehicle.currentMileage

### BUG 2: Post-Inspection Modal - Technician/Service Advisor & Quotation Button
**Status:** Needs Investigation & Fix

**Files to Update:**
- `src/components/PostInspectionModal.tsx` (or equivalent)
- `src/app/api/job-cards/[id]/route.ts` (GET endpoint to fetch job card with relations)

**Required Changes:**
1. API endpoint must include technician and service advisor in response
2. Modal must display these as read-only badges
3. "Make Quotation" button enabled based on `cardStatus === PRE_INSPECTION_COMPLETE`, NOT on presence of technician/advisor

### BUG 3: Pending Job Cards in Walk-Around Queue
**Files to Update:**
- `src/components/WalkAroundQueue.tsx` (or similar page)
- `src/app/api/job-cards/walk-around/route.ts` (API endpoint)

**Required Changes:**
1. Query filter: `WHERE cardStatus = 'AWAITING_PRE_INSPECTION'`
2. After Walk-Around submission: Update `cardStatus = 'PRE_INSPECTION_COMPLETE'`
3. Call `revalidatePath('/inspection/walk-around')` after status update

### BUG 4: Post-Implementation Re-asking Technician/Advisor ✅ DONE
- Status: Completed in previous phase
- Displays as read-only green badges

### FEATURE 5A: Close Job & Invoice Action
**New Page:** `src/components/CompletedJobsQueue.tsx`
**API:** `src/app/api/job-cards/[id]/invoice/route.ts`

**Requirements:**
1. Query: `WHERE cardStatus = 'COMPLETED'`
2. "Close Job & Invoice" button triggers:
   - Open read-only job card preview
   - Generate invoice from job card
   - Update `cardStatus = 'INVOICED'`
   - Transition to Pending Payment queue

### FEATURE 5B: Pending Payment Queue
**New Page:** `src/components/PendingPaymentQueue.tsx`
**API:** `src/app/api/invoices/pending/route.ts`

**Features:**
- Filter by customer, payment status, date range
- "Record Payment" action per row
- Days outstanding calculation
- Automatic archival to Payment History when paid

### FEATURE 6A: Payment Receipting
**Status:** Partially done in Phase 4a
**Needs:** PDF receipt generation, linking to invoice

### FEATURE 6B: Credit Customer Management
**Status:** Created in Phase 4b
**Needs:** Integration with job card blocking on SUSPENDED status

### FEATURE 6C: Payment Allocation
**New Component:** `src/components/PaymentAllocationDialog.tsx`
**Functionality:**
- Split payment across multiple invoices
- Track unallocated credit
- Allow allocation of unallocated amounts

### FEATURE 6D: Reconciliation View
**New Page:** `src/components/ReconciliationReport.tsx`
**Features:**
- Filter by date, customer, payment method
- Summary stats (total invoiced, received, outstanding)
- Unreconciled payment list
- Overdue invoice aging
- PDF/Excel export

### FEATURE 6E: Customer Statement Download
**New Component:** `src/components/CustomerStatementDialog.tsx`
**Features:**
- Period selector
- PDF generation with branding
- Ageing analysis (Current / 30 / 60 / 90+ days)
- Email distribution option

---

## PHASE 4: Implementation Order (Recommended)

1. **Schema & Migration** - Extend Prisma models
2. **Constants File** - Define status enum and mappings
3. **BUG 2 Fix** - Fetch technician/advisor, enable quotation button
4. **BUG 3 Fix** - Filter Walk-Around queue, persist status, revalidate
5. **FEATURE 5A** - Completed jobs page with invoice generation
6. **FEATURE 5B** - Pending payment queue page
7. **FEATURE 6C** - Payment allocation modal
8. **FEATURE 6D** - Reconciliation report
9. **FEATURE 6E** - Customer statement download with PDF

---

## Key Implementation Notes

### Status Progression
- Always use `JobCardStatus` enum, never hardcoded strings
- Import status constants everywhere
- One status = one page only (use mapping to enforce)

### Database Consistency
- All monetary fields: `Decimal` type, never `Float`
- Use Prisma transactions for multi-step operations (status + invoice generation)
- Call `revalidatePath()` after mutations affecting queue pages

### API Endpoints Pattern
```typescript
// Pattern for status-changing endpoints
export async function POST(req: Request) {
  const prisma = createPrisma();
  
  try {
    const data = await req.json();
    
    // Single atomic transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Fetch current record
      // Step 2: Validate state
      // Step 3: Perform action
      // Step 4: Update status
      return result;
    });
    
    // Revalidate affected pages
    revalidatePath('/affected-path');
    
    return NextResponse.json(result);
  } catch (e) {
    // Error handling
  }
}
```

---

## Testing Checklist

- [ ] Status progression follows defined ladder
- [ ] Each status appears on exactly one page
- [ ] Completed jobs generate invoices correctly
- [ ] Invoices move to pending payment queue
- [ ] Payments recorded and allocations working
- [ ] Partial payments tracked correctly
- [ ] Customer account suspended blocks job creation
- [ ] Statement PDF generated with proper formatting
- [ ] Reconciliation report accurate
- [ ] All monetary calculations use Decimal

---

## Dependencies
- @react-pdf/renderer (if not already present for PDF generation)
- Existing @/components/ui components (Card, Dialog, Button, etc.)
- Prisma with PostgreSQL

