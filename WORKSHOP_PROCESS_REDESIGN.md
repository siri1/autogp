# Workshop Process Redesign - Complete Workflow

## Current Problem

The workflow is ambiguous with unclear transitions. Vehicles move between stages without proper validation. Invoices can be generated before work is actually complete. PDFs are generated without preview. Completed vehicles have nowhere to go. Customers aren't tracked for payment status.

---

## REDESIGNED WORKSHOP PROCESS (9 Stages)

### Stage 1: APPOINTMENT (Scheduled)
**Status**: `appointment-scheduled`
**Location**: Appointments Menu
**Owner**: Service Advisor

**What happens:**
- Customer books appointment
- Vehicle details, technician, estimated duration captured
- Status: `scheduled`

**Exit Validation:**
- Must have: customer, vehicle, technician, date/time
- Action: "Check In" button appears in "Today's Appointments"

---

### Stage 2: CHECK-IN (Vehicle Arrives)
**Status**: `checked-in`
**Location**: Appointments Menu
**Owner**: Service Advisor / Receptionist

**What happens:**
- Vehicle physically arrives at workshop
- Record mileage IN, fuel level, vehicle condition
- Generate vehicle entry ID for tracking
- Appointment marked as `checked-in`

**Exit Validation:**
- Must have: mileage in, fuel level recorded
- Previous status must be: `scheduled`
- Action: "Start Inspection" button becomes available

---

### Stage 3: WALK-AROUND INSPECTION (Assessment)
**Status**: `inspection-in-progress` → `inspection-completed`
**Location**: Inspection Menu
**Owner**: Technician / Service Advisor

**What happens:**
- Damage assessment recorded
- Maintenance pack selected (defines FRT hours)
- Quotation generated for customer approval
- Inspection signed off

**Exit Validation:**
- Must have: inspection completed, maintenance pack selected, quotation
- Previous status must be: `checked-in`
- Inspection NOT signed until manager approves? OR signed by technician?
- Action: "Send for Job Approval" button

---

### Stage 4: JOB APPROVAL (Quotation Approved)
**Status**: `job-waiting-approval` → `job-approved`
**Location**: In-Service (Kanban) → Kitchen/Workshop Manager
**Owner**: Workshop Manager / Service Advisor

**What happens:**
- Quotation displayed to customer (via phone/email/in-person)
- Customer approves job
- Service Advisor adds parts from inventory
- Service Advisor selects labour items
- Job card created with all details
- Vehicle moved to "In-Service" kanban board

**Exit Validation:**
- Must have: customer approval, parts list, labour items
- Previous status must be: `inspection-completed`
- Must have at least one labour or parts item
- Appointment REMOVED from appointment list (moved to In-Service)
- Action: Vehicle appears in Kanban "Waiting for Bay Assignment"

---

### Stage 5: BAY ASSIGNMENT & CLOCKING (Work in Progress)
**Status**: `on-bay` → `work-in-progress`
**Location**: Clocking Menu → In-Service Kanban
**Owner**: Technician / Supervisor

**What happens:**
- Technician assigned to bay
- Vehicle added to workshop job list
- Technician clocks in
- Logs activities (brake pads removal, installation, testing, etc.)
- Tracks actual hours vs FRT
- Technician clocks out when work done

**Exit Validation:**
- Must have: clocking started (clock in time recorded)
- Previous status must be: `job-approved`
- Technician CANNOT clock out until at least 1 activity logged
- Clocking data automatically creates TimeCharge records
- Action: "Mark Service Completed" button appears for technician/supervisor

---

### Stage 6: SERVICE COMPLETION REVIEW (Quality Check)
**Status**: `work-in-progress` → `service-completed`
**Location**: In-Service Kanban → QC/Wash → Ready for Inspection
**Owner**: Workshop Manager / Quality Control Technician

**What happens:**
- Workshop manager reviews completed work
- Confirms all items from job card were completed
- Verifies quality (test drive, functional tests)
- Records any issues (if work not done properly)
- Classifies service as: `service-completed` OR `rework-needed`

**Exit Validation (IF `service-completed`):**
- Must have: completion review form signed
- Previous status must be: `work-in-progress` with clocking completed
- Can only be set by: Workshop Manager or QC Technician
- IF `rework-needed`: Vehicle moves back to `on-bay` for additional work
- Action: "Generate Invoice" button becomes available

**Exit Validation (IF `rework-needed`):**
- Return to Stage 5 (Bay Assignment)
- Technician clocks in again for additional work
- New clocking session added to same job

---

### Stage 7: INVOICE GENERATION (Billing)
**Status**: `service-completed` → `invoiced`
**Location**: Jobs/Quotations Menu
**Owner**: Service Advisor / Accounting

**What happens:**
- System retrieves: parts (inventory), FRT labour (from job card), extra hours (from clocking)
- Calculates invoice totals (3-tier billing)
- Generates invoice PDF
- **NEW**: Shows PDF PREVIEW first
  - User can review details
  - Can adjust if needed (e.g., apply discount)
  - Then choose: Print, Download, Send Email, or Cancel
- Updates customer with invoice (email or print)
- Payment status set to `pending`
- Generates Gate Pass PDF (with preview)
- Generates Time Summary Sheet (with preview)

**Exit Validation:**
- Must have: service marked as `service-completed`
- Must have: clocking data OR manually entered hours
- Must have: parts and labour items
- Previous status must be: `service-completed`
- Cannot generate invoice twice for same job
- Action: Vehicle moves to Stage 8

---

### Stage 8: FINAL VEHICLE INSPECTION (Exit Check)
**Status**: `invoiced` → `ready-for-pickup`
**Location**: In-Service / Vehicles Ready
**Owner**: Receptionist / Service Advisor

**What happens:**
- Record mileage OUT
- Verify vehicle condition
- Confirm all items returned (floormats, interior items, etc.)
- Vehicle moved to "Ready for Pickup" area
- Customer notified vehicle is ready

**Exit Validation:**
- Must have: mileage out recorded
- Must have: invoice generated
- Can proceed even if payment not received (for credit customers)
- Action: Customer can pick up vehicle

---

### Stage 9: JOB COMPLETION & HISTORY (Archival)
**Status**: `ready-for-pickup` → `completed`
**Location**: Completed Jobs / Vehicle History
**Owner**: System

**What happens:**
- Customer picks up vehicle
- Vehicle MOVED to "Completed Jobs" module
- Complete service history attached to vehicle record:
  - Date, technician, work performed, costs, payment status
  - Accessible from: Vehicle Database, CRM Customer Record
- If payment pending: moved to "Outstanding Invoices" module (see below)

---

## NEW MODULE: CUSTOMER INVOICING & CREDIT

### Overview
Tracks invoice payment status, outstanding balances, and credit customers (fleet).

### Three Views:

#### 1. PENDING INVOICES
**Status**: `pending`
- Invoice generated but payment not received
- Shows: Customer, amount, date invoiced, due date
- Actions: Mark Paid, Send Reminder, Write Off (with approval)

#### 2. PAID INVOICES
**Status**: `paid`
- Payment received and verified
- Shows: Customer, amount, payment date, receipt reference
- Actions: View receipt, Print paid invoice

#### 3. CREDIT ACCOUNTS (Fleet Customers)
**Status**: `credit-account`
- Fleet customers with running account balance
- Shows: Customer, outstanding balance, payment terms (Net 30, Net 60, etc.)
- Outstanding jobs list (all unpaid invoices for this customer)
- Actions: Generate statement, mark payment received, adjust balance

**Example:**
```
ACME Logistics (Fleet Customer)
├─ Outstanding Balance: AOA 45,000.00
├─ Credit Limit: AOA 100,000.00
├─ Available Credit: AOA 55,000.00
│
├─ Invoice INV-2026-0015: AOA 15,000 (30 days overdue)
├─ Invoice INV-2026-0018: AOA 12,000 (15 days overdue)
├─ Invoice INV-2026-0022: AOA 18,000 (5 days old)
│
└─ Payment Terms: Net 30 days
```

---

## VEHICLE HISTORY MODULE

### Accessible From:
1. Vehicle Database → Click vehicle → "Service History" tab
2. CRM → Click customer → "Vehicles & History" section
3. Completed Jobs → Click vehicle → Full history

### Shows:
- **Service Records**
  - Date, Job Number, Service Type, Technician
  - Hours worked (FRT vs Actual), parts used
  - Cost breakdown (parts, labour, extra hours)
  - Invoice number and amount
  - Payment status

- **Timeline View**
  - Visual calendar/timeline of all services
  - Mileage progression
  - Maintenance patterns
  - Costs over time

- **Statistics**
  - Total services: 25
  - Total cost: AOA 125,000
  - Average cost per service: AOA 5,000
  - Most common service: Oil changes (8x)
  - Preferred technician: Mike Rodriguez

- **Export Options**
  - Download full service history as PDF
  - Export to Excel with all details

---

## APPOINTMENT LIST MANAGEMENT

### Current State (WRONG)
- Appointments stay in list even after vehicle checked in
- Inspection doesn't remove appointment
- List becomes cluttered and confusing

### New State (CORRECT)
- Appointment created: appears in "Scheduled Appointments"
- Check-In completed: appointment moves to "In-Service" (with job reference)
- Job completed & invoice generated: appointment marked as `completed`
- **Removed from main appointment list** (archived)
- Still accessible via: Vehicle history, Customer history, Completed jobs

### Filter Options:
1. **Today's Appointments**
   - Only `scheduled` and `checked-in` status
   - Shows: time, customer, vehicle, technician
   - Actions: Check In, Start Inspection

2. **In-Service (Currently Working)**
   - Status: `job-approved`, `on-bay`, `work-in-progress`, `service-completed`
   - Shows: vehicle, owner, technician, stage, time in bay
   - Actions: Move stage, view job card, mark complete

3. **Ready for Pickup**
   - Status: `ready-for-pickup`
   - Shows: vehicle, customer, invoice amount
   - Action: Confirm pickup

4. **Completed This Week**
   - Status: `completed`
   - Archive for reference
   - Access via: Vehicle database or CRM

---

## PDF PREVIEW SYSTEM

### For All Generated PDFs:

**Before PDF is finalized:**
1. System generates PDF
2. Shows preview in dialog/modal
3. User sees exact content (invoice, inspection, gate pass)
4. Options appear:
   - **"Review & Print"** → Open print dialog → physical copy
   - **"Download PDF"** → Save to computer
   - **"Send via Email"** → Opens email composer, attaches PDF
   - **"Save & Close"** → Saves to job record, closes dialog
   - **"Cancel"** → Discard PDF, return to edit

**Applies to:**
- Invoice PDF
- Inspection Sheet PDF
- Gate Pass PDF
- Time Summary Sheet PDF
- Customer receipt PDF
- Service history PDF (from vehicle history)

### Example: Invoice Preview Dialog

```
┌─ Invoice Preview ─────────────────────────────┐
│                                               │
│  [Preview Area - Shows actual PDF content]   │
│  - Customer details                          │
│  - Parts (Brake Pads $150, Oil $50)         │
│  - Labour (FRT 4.0h @ $375 = $1,500)        │
│  - Extra hours (0.33h @ $50 = $16.50)       │
│  - Total: $1,716.50 + VAT = $1,956.81       │
│                                               │
│  [Adjustment options - optional]             │
│  - Apply discount: [____]%                   │
│  - Add note: [_____________]                 │
│                                               │
│  [Action buttons]                            │
│  [Review & Print] [Download] [Email] [Save] │
│  [Cancel]                                    │
└───────────────────────────────────────────────┘
```

---

## VALIDATION RULES

### Stage Transitions (STRICT)

```
APPOINTMENT-SCHEDULED
  └─ Check-In button available?
     YES if: appointment status = scheduled AND today's date
     ACTION: "Check In"
     
CHECK-IN
  └─ Start Inspection button available?
     YES if: mileage in recorded AND fuel level recorded
     ACTION: "Start Inspection"
     
INSPECTION-IN-PROGRESS
  └─ Send for Approval button available?
     YES if: inspection completed AND maintenance pack selected AND quotation generated
     ACTION: "Send for Job Approval"
     
JOB-WAITING-APPROVAL
  └─ Approve & Create Job Card button available?
     YES if: customer approved (signature or verbal confirmation logged)
     ACTION: "Create Job Card"
     
JOB-APPROVED
  └─ Assign to Bay button available?
     YES if: at least one parts OR labour item added
     ACTION: Move to "On Bay"
     
ON-BAY
  └─ Clock Out button available?
     YES if: clocked in AND at least one activity logged
     ACTION: "Clock Out & Mark Complete"
     
WORK-IN-PROGRESS
  └─ Mark Service Completed button available?
     YES if: clocked out AND completion review done
     NO if: rework needed
     ACTION: "Mark Service Completed" → moves to SERVICE-COMPLETED
     
SERVICE-COMPLETED
  └─ Generate Invoice button available?
     YES if: all work items verified complete
     ACTION: "Generate Invoice"
     
INVOICED
  └─ Mark Ready for Pickup button available?
     YES if: mileage out recorded AND vehicle inspected
     ACTION: "Mark Ready for Pickup"
     
READY-FOR-PICKUP
  └─ Move to Completed button available?
     YES if: customer picked up vehicle (manual confirmation)
     ACTION: "Complete Job" → moves to COMPLETED
```

### Business Rules

1. **Cannot skip stages** - Must go through all 9 in order
2. **Cannot generate invoice before service completed** - Strict validation
3. **Cannot clock out without activity** - At least one activity required
4. **Cannot approve job without customer approval** - Logged confirmation required
5. **Cannot complete job without final inspection** - Mileage out required
6. **Cannot remove appointment until job completed** - Appointment stays attached
7. **Cannot pay invoice until vehicle picked up** - Logical flow

---

## EXAMPLE: COMPLETE WORKFLOW (Day 1-3)

### DAY 1: Thursday, 09:00 AM

**Stage 1-2: Appointment & Check-In**
- 09:00 - John Smith brings in BMW X5 (plate LD-12-34-AB)
- Service Advisor: Creates appointment
  - Estimated duration: 4 hours (maintenance)
  - Assigned to: Mike Rodriguez
- 09:15 - Customer at desk
  - Check-In recorded: Mileage IN: 45,230 km, Fuel: 1/2 tank, Condition: Normal
  - Status: `checked-in`
  - Appointment disappears from "Scheduled" list
  - Moves to "In-Service" list

**Stage 3: Inspection**
- 09:30 - Technician Mike starts walk-around
  - Assesses vehicle condition
  - Marks damage zones
  - Identifies maintenance needs
  - Selects "Full Service Pack" (4.0 FRT hours)
  - System generates quotation: Parts $200 + Labour $1,500 = $1,700 + VAT
- 10:00 - Inspection completed and signed
  - Status: `inspection-completed`

**Stage 4: Job Approval**
- 10:15 - Service Advisor calls customer
  - "Quotation ready: $1,956 total"
  - Customer approves
- 10:30 - Service Advisor approves job
  - Adds parts: Brake pads, oil, filter
  - Adds labour: Full service pack (4 FRT hours)
  - Creates job card
  - Vehicle status: `job-approved`
  - Kanban card appears: "Waiting for Bay Assignment"

---

### DAY 1: Afternoon - 14:00

**Stage 5: Bay Assignment & Work**
- 14:00 - Vehicle assigned to Bay 2
  - Mike clocks in: "Clock In" button clicked
  - Timer starts
- 14:05 - Mike logs activity: "Removed old brake pads" → 10 minutes
- 14:15 - Mike logs activity: "Installed new pads" → 15 minutes
- 14:30 - Mike logs activity: "Oil change started" → 20 minutes
- 14:50 - Mike logs activity: "Oil filter replacement" → 5 minutes
- 14:55 - Mike logs activity: "Final checks & test drive" → 25 minutes
- 15:20 - Work complete, Mike clocks out
  - System summary:
    - Clocked In: 14:00, Clock Out: 15:20
    - Total time: 1 hour 20 minutes
    - FRT allocated: 4.0 hours
    - Actual hours: 1.33 hours
    - Overage: 0.0 hours (finished EARLY!)
  - System creates:
    - ClockEntry record
    - TimeActivity records (5 activities logged)
    - TimeCharge: FRT Labour = $1,500 (fixed, regardless of actual time)
- 15:20 - Mike marks "Service Complete"
  - Status: `work-in-progress`
  - Vehicle moves to QC bay for inspection

---

### DAY 1: Late Afternoon - 16:00

**Stage 6: Service Completion Review**
- 16:00 - QC Manager reviews work
  - Checks all items completed: ✓ Brake pads ✓ Oil change ✓ All filters
  - Test drive done: ✓ Brakes working ✓ Engine smooth
  - No issues found
  - Signs off: "Service Completed"
  - Status: `service-completed`
- 16:15 - QC Manager clicks "Generate Invoice"
  - System calculates:
    - Parts: $200 (from inventory costs)
    - Labour (FRT): $1,500 (fixed)
    - Extra Hours: $0 (finished early, no overage)
    - Subtotal: $1,700
    - VAT (14%): $238
    - **TOTAL: $1,938**
  - System generates PDFs:
    1. **Invoice PDF**
       - Shows all details
       - Preview displayed
       - Manager clicks "Download" → saved to job record
       - Manager clicks "Email to Customer" → email sent
    2. **Time Summary Sheet**
       - All 5 activities listed with times
       - FRT vs actual comparison
       - Preview shown
       - Downloaded and attached to job
    3. **Gate Pass**
       - Vehicle details, mileage out (not yet, see next step)
       - Preview shown
       - Will be printed at exit
  - Status: `invoiced`
  - Payment status: `pending`
  - Appointment marked: `completed`
  - Removed from appointment list

---

### DAY 1: End of Day - 17:00

**Stage 7: Final Inspection & Pickup**
- 17:00 - Vehicle ready
  - Final inspection: Mileage OUT: 45,310 km (80 km test drive)
  - Condition check: ✓ Good
  - Items returned: ✓ All
  - Status: `ready-for-pickup`
- 17:15 - Customer arrives for pickup
  - Service Advisor:
    - Hands over invoice (printed from preview)
    - Hands over time summary sheet
    - Hands over gate pass (now with mileage out filled in)
    - Customer signs off on completion
  - Status: `completed`
  - Vehicle MOVED to "Completed Jobs" module
  - Appointment completely removed

---

### FRIDAY: Accounting

**In Accounting Module:**
- Invoice posted: JOB-2026-001
- Parts: $200 (inventory reduction)
- Labour: $1,500 (revenue)
- Extra: $0
- Customer: John Smith
- Payment: Pending (add to "Outstanding Invoices")

**In Vehicle History:**
- BMW X5 (LD-12-34-AB)
  - Service on Thursday (Date)
  - Full Service performed
  - Technician: Mike Rodriguez
  - Cost: $1,938
  - Status: Completed, Invoice paid pending
  - Mileage: 45,230 km → 45,310 km

---

## SUMMARY: KEY CHANGES

✅ **9 Clear Stages** with strict validation rules
✅ **Service Completion Review** - prevents premature invoicing
✅ **PDF Preview System** - all documents reviewed before final action
✅ **Customer Invoicing Module** - tracks payments and credit accounts
✅ **Completed Jobs Module** - vehicles move here after completion
✅ **Vehicle History** - complete service record attached to vehicle
✅ **Appointment Cleanup** - removed from list when completed
✅ **Stage Transitions** - validated at each step
✅ **Business Rules** - enforced throughout workflow
✅ **Fleet/Credit Customers** - full support for account-based billing

This is a production-ready workshop management system.
