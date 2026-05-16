# AutoGP Comprehensive Workflow Audit Report
**Date:** 2026-05-16  
**Scope:** Booking → Quotation → Job Card → Invoicing → Payment workflow analysis

---

## Executive Summary

AutoGP's workflow is **partially implemented and has critical gaps** in automation and state persistence. The application follows a manual, multi-step process where each stage (Booking → Quotation → Job Card → Invoice → Payment) is created manually rather than flowing automatically. Several data sources are in-memory only (Appointments, VehiclesInService), while others are database-backed, creating consistency risks.

**Critical Findings:**
- No automatic workflow progression (each stage is manual)
- Dual status system on Jobs (confusing `status` string + `cardStatus` enum)
- Payment endpoints incomplete (`/api/invoices/[id]/pay` and `/api/invoices/[id]/post` don't exist)
- Appointment booking not persisted to database
- VehiclesInService in-memory only (work history lost)
- Missing approval workflow with role-based access

---

## 1. Booking & Appointment Creation

### Current State
- **Model**: `Appointment` (database-backed, 12 fields)
- **Fields**: appointmentNumber, date, time, duration, customer details, vehicle details, technician assignment, serviceType, status
- **Status values** (string, not enum): `scheduled`, `confirmed`, `checked-in`, `in-progress`, `completed`, `no-show`, `cancelled`
- **Creation**: Via `AppointmentBooking.tsx` component (React state)
- **Persistence**: **NOT persisted to database** — component uses in-memory SAMPLE_APPOINTMENTS

### UI/UX
- Appointments shown in calendar view with quick booking UI
- Technician and bay assignment available
- Walk-around inspection linked

### Issues
1. **No database API**: Appointments created in component are not saved to database
2. **Sample data only**: SAMPLE_APPOINTMENTS used as fallback, never replaced by database
3. **Status is string**: Should use enum like `JobCardStatus` for consistency
4. **No sync with Jobs**: Appointment creates VehicleInService record, but link is lost if data reloads
5. **No validation**: Technician availability, bay conflicts not validated

### Gap
**MAJOR**: Appointments are created but not persisted. The `Appointment` model exists in schema but has no corresponding API routes for POST/PUT/GET operations.

---

## 2. Quotation Creation & Management

### Current State
- **Model**: `Quotation` (database-backed, 10 fields)
- **Key fields**: quotationNumber, date, validUntil, items (JSON), subtotal, vatAmount, total, status, approvedDate
- **Status values** (string): `draft`, `sent`, `approved`, `rejected`, `expired`, `pending`
- **Items storage**: JSON array in single column (no normalized line items table)
- **Creation**: Via `QuotationsJobs.tsx` component
- **API**: `GET /api/quotations` exists (reads from database or SAMPLE_QUOTATIONS fallback)

### Features
- Add spare parts via PartsPickerDialog
- Add labour items via LabourPickerDialog
- Calculate subtotal, VAT (14%), total
- Export quotation to PDF
- Submit quotation to customer

### Issues
1. **No approval workflow**: Status changes to 'approved' but no role-based access control
2. **Items as JSON**: Line items not normalized; can't track individual line item changes
3. **No revision history**: If quotation is revised, old version lost
4. **No mandatory approver field**: Schema doesn't require approval by specific user
5. **No automatic Job creation**: Quotation approval doesn't trigger Job card creation

### Gap
**MODERATE**: Quotation creation exists and works, but the transition from "approved quotation" to "job card" is manual and not automatic.

---

## 3. Quotation Approval Workflow

### Current State
- **Approval mechanism**: Status field changed from `draft` → `sent` → `approved` (in UI)
- **Role-based access**: **NOT implemented** — any user can approve any quotation
- **Approval notifications**: **NOT implemented**
- **Auto-creation of Job Card**: **NOT implemented**

### Issues
1. **No role checks**: Service advisor, manager, customer roles not distinguished
2. **No audit trail**: Who approved? When? Why? No history recorded
3. **No approval conditions**: Can approve over-budget quotation? No validation
4. **Manual next step**: After approval, user must manually convert quotation to job card
5. **No conditional logic**: Same approval process for all service types

### Gap
**CRITICAL**: There is no approval workflow. Status is a text field that can be changed freely with no authorization, notification, or automatic downstream action.

---

## 4. Job Card / Work Order Creation & Tracking

### Current State
- **Primary Model**: `Job` (database-backed)
- **Secondary Model**: `VehicleInService` (in-memory only, sample data in `VehiclesInService.tsx`)
- **Key fields (Job)**: jobNumber, quotationId, customerId, vehicle details, items (JSON), subtotal, vatAmount, total, invoiceId, cardStatus, status
- **Status system** (DUAL/CONFUSING):
  - `status` (string): "pending", "completed" — legacy field
  - `cardStatus` (JobCardStatus enum): 11 statuses (CHECKED_IN → PAID)

### CardStatus Enum (11 statuses)
```
CHECKED_IN → AWAITING_PRE_INSPECTION → PRE_INSPECTION_COMPLETE
→ QUOTATION_RAISED → AWAITING_APPROVAL → APPROVED → IN_PROGRESS
→ COMPLETED → INVOICED → PARTIALLY_PAID → PAID
```

### Creation Process
1. Quotation created (status: `draft`)
2. User manually clicks "Convert to Job" (via UI)
3. `convertQuotationToJob()` called (transforms data)
4. Job created with cardStatus: CHECKED_IN
5. VehicleInService record created in-memory (separate from Job!)

### VehicleInService (In-Memory Only)
- **Data**: jobNumber, vehicle, technician, bay, stage
- **Stages**: waiting-for-walkaround, waiting-for-approval, on-bay, diagnosis, service-completion-review, quality-control, washing, waiting-for-collection
- **Persistence**: Component state only — data lost on page reload
- **Integration**: NOT linked to Job model; separate data stream

### Issues
1. **Dual status system is confusing**: Why both `status` (string) and `cardStatus` (enum)?
   - `status` used in older code for "completed" check
   - `cardStatus` used for actual workflow tracking
   - Migration incomplete
2. **VehiclesInService not persisted**: Work progress tracked in-memory only
3. **Items duplicated**: Job.items stored as JSON, same as Quotation.items (no normalization)
4. **No automatic progression**: User must manually change status at each stage
5. **No validation**: Can't validate technician is free, bay is available
6. **Invoiced/Paid statuses redundant**: Invoicing already tracked in Invoice model

### Gap
**CRITICAL**: Job card creation is manual, not automatic on quotation approval. VehiclesInService (actual work tracking) is in-memory only and completely separate from Job model in database.

---

## 5. Invoicing Process

### Current State
- **Model**: `Invoice` (database-backed, 15 fields)
- **Key fields**: invoiceNumber, jobId (unique), customerId, status (enum), issuedAt, dueDate, paidAt, paymentMethod, paymentReference
- **Status enum** (4 values): `PENDING_PAYMENT`, `PAID`, `POSTED_TO_ACCOUNT`, `CANCELLED`
- **Creation**: Manual via `CustomerInvoicing.tsx` component
- **API Endpoints**:
  - `GET /api/invoices` — lists all invoices
  - `GET /api/invoices/pending` — lists jobs ready to invoice
  - `GET /api/invoices/[id]` — fetches single invoice with customer and payments
  - `DELETE /api/invoices/[id]` — deletes invoice with cascade
  - `POST /api/invoices` — creates new invoice (via CustomInvoicing component)
  - `POST /api/invoices/[id]/payments` — **DEPRECATED** (returns 405, suggests using `/pay` or `/post`)

### UI/UX
- Invoicing Workflow component shows "Ready" tab (completed jobs)
- Job review modal shows parts, labour, totals
- "Confirm & Issue Invoice" button creates invoice

### Issues
1. **Manual creation**: Not automatic when job reaches COMPLETED status
2. **Missing endpoints**: `/api/invoices/[id]/pay` and `/api/invoices/[id]/post` don't exist yet
3. **No payment type routing**: UI should open different payment modal based on customer type, but routing not implemented
4. **Invoice auto-generation**: Schema supports it, but API layer not complete
5. **No receipt generation**: Receipt referenced in PaymentRecordingDialog but not implemented

### Gap
**MODERATE**: Invoice creation works but is manual. Payment endpoints incomplete.

---

## 6. Payment Recording

### Current State
- **Models**: `Payment` (database-backed), `PaymentAllocation` (database-backed), `AgedDebt` (database-backed)
- **Payment fields**: paymentNumber, invoiceId, customerId, amount, paymentDate, method, reference, receiptNumber
- **Methods**: Cash, Bank Transfer, Cheque, Mobile Money
- **Components**:
  - `PaymentRecordingDialog.tsx` — **stub implementation** (calls `/api/invoices/{id}/payments` which returns 405)
  - `CashPaymentModal.tsx` — **referenced in CustomerInvoicing but implementation incomplete**
  - `CreditPostModal.tsx` — **referenced in CustomerInvoicing but implementation incomplete**

### UI/UX (Partial)
- PaymentRecordingDialog shows:
  - Payment date picker
  - Amount received (number input)
  - Outstanding balance calculation
  - Payment method dropdown
  - Reference field
  - Notes
- Success state shows receipt number

### Missing Payment Endpoints
The following endpoints are referenced in code but **DO NOT EXIST**:
1. **`POST /api/invoices/[id]/pay`** (cash payment)
   - Expected: Record payment, update Invoice status to PAID, update Job status to PAID, create Payment record
2. **`POST /api/invoices/[id]/post`** (credit posting)
   - Expected: Post to account, update Invoice status to POSTED_TO_ACCOUNT, update Customer.currentBalance, create AgedDebt

### Issues
1. **Payment API incomplete**: Core endpoints not implemented
2. **No customer type routing**: Should route CASH customers to `/pay` and CREDIT customers to `/post`, but no logic in place
3. **No receipt generation**: Receipt referenced but not built
4. **No partial payment logic**: PaymentAllocation model exists but not used
5. **No credit limit validation**: CreditPostModal should check `customer.creditLimit` vs `currentBalance` but endpoint doesn't exist

### Gap
**CRITICAL**: Payment workflow is 50% complete. UI exists but API endpoints missing. Cannot record payments to database.

---

## 7. Customer Credit Accounts

### Current State
- **Model**: `Customer` (database-backed, with credit fields added)
- **Credit fields**: customerType (CASH | CREDIT), creditLimit, currentBalance, paymentTermsDays
- **Account tracking**: Via AgedDebt model (linked invoices, outstanding amounts)
- **API**: `GET /api/customers/[id]/account` exists (returns credit info + invoices + aged debts)

### Features
- Credit type assignment per customer
- Credit limit enforcement (in UI, not API)
- Balance tracking
- Aged debt reporting

### Issues
1. **No partial payment tracking**: How is a partial payment allocated to multiple invoices?
2. **No credit freeze logic**: No automatic blocking when over limit
3. **No aging report**: AgedDebt exists but no reporting UI

### Gap
**MINOR**: Customer credit structure is complete in schema, but payment routing logic to use this data is incomplete.

---

## 8. Data Persistence & Source Conflicts

### What's Database-Backed
- Customer
- Appointment (schema exists but no API)
- Quotation
- Job
- Invoice, Payment, PaymentAllocation, AgedDebt
- VehicleInService (schema exists but not used; in-memory SAMPLE_IN_SERVICE used instead)

### What's In-Memory Only (Lost on Reload)
- SAMPLE_APPOINTMENTS (appointment list)
- SAMPLE_QUOTATIONS (quotation list)
- SAMPLE_JOBS (job/work order list)
- SAMPLE_IN_SERVICE (vehicles in service, work tracking)
- SAMPLE_INVOICES (invoice list)

### Risk
When database has real data but component still uses SAMPLE_ data, users see incorrect or missing information.

**Example**: CompletedJobs was recently fixed to fetch from database instead of SAMPLE_COMPLETED_JOBS, but many other components may still use sample data.

---

## 9. Conflict Analysis

### Conflict 1: Dual Status System on Job
| Field | Type | Usage | Issue |
|-------|------|-------|-------|
| `Job.status` | String | "pending", "completed" | Legacy, unclear purpose |
| `Job.cardStatus` | JobCardStatus enum | 11-step workflow | Primary tracking |

**Resolution needed**: Remove `status` field or clarify its purpose.

### Conflict 2: Quotation vs Job Items
- Quotation items stored in `Quotation.items` (JSON)
- Job items copied to `Job.items` (JSON)
- Both are JSON arrays with no normalization
- Changes to Quotation don't update Job items after creation

**Resolution needed**: Normalize items to separate table linked to both models.

### Conflict 3: Job vs VehiclesInService
- `Job` model tracks work order data
- `VehiclesInService` component tracks work progress (stage: on-bay, diagnosis, etc.)
- Both use same jobNumber but are completely separate data sources
- VehiclesInService not in database

**Resolution needed**: Migrate VehiclesInService to database as `Job.stage` or separate linked model, remove duplicate tracking.

### Conflict 4: Invoice Creation Timing
- Invoice can be created manually via UI anytime after job exists
- No automatic creation when job reaches COMPLETED status
- No validation that job is actually complete

**Resolution needed**: Determine if invoices should auto-create or if manual is intentional.

### Conflict 5: Payment Method Routing Not Implemented
- Customer model has `customerType` (CASH or CREDIT)
- UI has stubs for CashPaymentModal and CreditPostModal
- But no logic routes to correct modal based on customer type
- PaymentRecordingDialog is shown for all customers

**Resolution needed**: Implement customer type check in CustomerInvoicing, route to correct payment modal.

---

## 10. Workflow Gap Map

```
BOOKING
   ↓ (manual, persisted)
APPOINTMENT
   ↓ (manual, component creates VehiclesInService in-memory)
VEHICLE IN SERVICE (in-memory, lost on reload)
   ↓ (manual)
QUOTATION (database)
   ↓ (manual, no validation)
APPROVAL (no workflow, anyone can approve)
   ↓ (manual conversion required by user)
JOB CARD (database, dual status system)
   ↓ (manual stage progression)
COMPLETION (cardStatus: COMPLETED)
   ↓ (manual invoice creation)
INVOICE (database)
   ↓ (manual payment recording)
PAYMENT (API missing, can't record)
   ✗ BLOCKED: /api/invoices/[id]/pay and /api/invoices/[id]/post don't exist
```

---

## 11. Implementation Checklist Status

### Phase 1: Fixed Invoicing (COMPLETE ✓)
- [x] Fixed pending invoices endpoint (map over correct dataset)
- [x] Seed database with completed jobs
- [x] Refactor CompletedJobs to fetch from database
- [x] Create API endpoints for jobs CRUD
- [x] End-to-end invoicing workflow verified

### Phase 2: Payment Workflow (IN PROGRESS)
- [x] Schema updated (enums, customer fields, invoice fields, AgedDebt model)
- [x] Customer credit account API
- [x] UI stubs (CashPaymentModal, CreditPostModal)
- [ ] POST `/api/invoices/[id]/pay` endpoint (cash payment handler)
- [ ] POST `/api/invoices/[id]/post` endpoint (credit posting handler)
- [ ] Wire payment modal routing in CustomerInvoicing
- [ ] Receipt generation
- [ ] Payment allocation logic

### Phase 3: Workflow Automation (NOT STARTED)
- [ ] Auto-create Job Card on Quotation approval
- [ ] Auto-create Invoice on Job completion
- [ ] Migrate VehiclesInService to database
- [ ] Create Appointment API endpoints
- [ ] Implement approval workflow with role-based access
- [ ] Add approval notifications

### Phase 4: Data Cleanup (NOT STARTED)
- [ ] Remove or clarify `Job.status` field (vs `cardStatus`)
- [ ] Normalize line items to separate table
- [ ] Consolidate sample data or remove completely
- [ ] Add data validation at API boundaries

---

## 12. Critical Path to Working Workflow

### Minimum to reach "payments work end-to-end":
1. Implement POST `/api/invoices/[id]/pay` endpoint
2. Implement POST `/api/invoices/[id]/post` endpoint  
3. Wire payment modal routing based on `customer.customerType`
4. Complete CashPaymentModal and CreditPostModal components
5. Test cash and credit payment paths

### Minimum for "full workflow automation":
1. All of above +
2. Auto-create Invoice on Job.cardStatus = COMPLETED
3. Auto-create Job Card on Quotation.status = approved
4. Migrate VehiclesInService to database
5. Implement Appointment POST/PUT/GET APIs

---

## 13. Recommendations

### Immediate (Complete Phase 2)
1. **Implement payment endpoints** — unblock payment recording
2. **Wire payment routing** — show correct modal based on customer type
3. **Complete modal components** — finish CashPaymentModal, CreditPostModal

### Short-term (Phase 3)
1. **Add workflow automation** — auto-create Job and Invoice on status changes
2. **Migrate VehiclesInService** — persist work progress to database
3. **Clarify dual status** — remove `Job.status` or consolidate logic

### Long-term (Phase 4)
1. **Normalize line items** — create QuotationLineItem, JobLineItem tables
2. **Add approval workflow** — role-based access, notifications
3. **Remove sample data** — rely entirely on database
4. **Add validation** — technician availability, bay conflicts, credit limits

---

## Conclusion

AutoGP has a **functional but incomplete workflow**. The invoicing pipeline (completed job → invoice creation) recently fixed in Phase 1 now works. Payment recording is architecturally designed but API endpoints are incomplete. The broader workflow (booking → quotation → job → invoice → payment) exists but is entirely manual with no automatic progression.

**Current state: ~70% complete**
- Booking: 40% (schema exists, no API, not persisted)
- Quotation: 80% (works, no approval workflow)
- Job Card: 60% (works, but VehiclesInService in-memory, dual status confusing)
- Invoicing: 80% (works, manual creation)
- Payment: 40% (UI 70%, API 0%)

**Readiness**: Ready for Phase 2 implementation (payment endpoints). Phase 3 (automation) can run in parallel if needed.

