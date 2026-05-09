# COMPREHENSIVE APP ANALYSIS & TIME CLOCKING INTEGRATION

## All 18 Modules in AutoGP

| Menu | Purpose | Status | Clocking Connected |
|------|---------|--------|-------------------|
| Dashboard | KPI Summary, Quick Stats | ✅ | Needs time data |
| Appointments | Schedule services, manage bookings | ✅ | Triggers clocking |
| Inspection | Walk-around, damage assessment | ✅ | Feeds to clocking |
| In-Service | Kanban board, service stages | ✅ | Clocking triggered here |
| Jobs/Quotations | Quote → Job → Invoice | ✅ | Receives clocking data |
| Customers/CRM | Customer database | ✅ | Invoice to customer |
| Vehicles | Vehicle database, mileage | ✅ | Mileage in/out |
| Parts | Inventory, stock levels | ✅ | Parts used tracking |
| Maintenance | Labour packs, SRT catalogue | ✅ | FRT hours defined |
| **Clocking** | **Time tracking system** | 🆕 **NEW** | **CENTER OF WORKFLOW** |
| KPIs | Efficiency metrics | ✅ | Powered by clocking |
| Accounting | Double-entry bookkeeping | ✅ | Posts clocking charges |
| Reporting | Export data, analytics | ✅ | Clocking reports |
| Branches | Multi-branch management | ⏳ Future | Clocking per branch |
| Users | User management | ⏳ Future | Technician users |
| Settings | Configuration | ⏳ Future | Clocking rates |
| Workflow | Visual workflow | ⏳ Future | Includes clocking |
| Fleet | Fleet management | ⏳ Future | Vehicle utilization |

---

## THE COMPLETE FLOW: Appointment to Invoice

```
1. APPOINTMENT BOOKING (Appointments Menu)
   ├─ Select customer
   ├─ Select vehicle
   ├─ Assign technician
   ├─ Set estimated duration (e.g., 4 hours)
   └─ Status: scheduled

2. CHECK-IN (Appointments Menu)
   ├─ Vehicle mileage IN recorded
   ├─ Fuel level recorded
   └─ Status: checked-in

3. WALK-AROUND INSPECTION (Inspection Menu)
   ├─ Damage assessment
   ├─ Select maintenance packs (defines FRT hours)
   ├─ Quotation PDF generated
   └─ Vehicle moves to Kanban

4. JOB APPROVAL (In-Service Menu - Kanban)
   ├─ Job card opened
   ├─ Parts selected (from Parts Inventory)
   ├─ Labour packs selected (FRT hours locked in)
   ├─ Extra labour items added (hourly rate)
   └─ Ready for execution

5. 🆕 TECHNICIAN CLOCKING (NEW Clocking Menu)
   ├─ CLOCK IN
   │  ├─ Technician clicks "Clock In" on job
   │  ├─ System records: timestamp, technician, job
   │  └─ Timer starts
   │
   ├─ LOG ACTIVITIES (every action tracked)
   │  ├─ "Removed old brake pads" - 10 min
   │  ├─ "Installed new pads" - 15 min
   │  ├─ "Tested brakes" - 5 min
   │  ├─ "Parts: Brake Pads (2)" - cost from inventory
   │  └─ [More activities as needed]
   │
   ├─ PARTS TRACKING
   │  ├─ When part used: record part #, qty, time spent
   │  ├─ Cost automatically pulled from Parts Inventory
   │  └─ Deduct from stock
   │
   └─ CLOCK OUT
      ├─ Total time: 4.5 hours
      ├─ FRT hours available: 4.0
      ├─ Overage hours: 0.5
      └─ All activities logged

6. INVOICE GENERATION (Jobs/Quotations Menu)
   ├─ Calculate 3-tier charges:
   │  ├─ TIER 1 PARTS: $800
   │  │  ├─ Source: Parts used in clocking
   │  │  ├─ Cost: From Parts Inventory
   │  │  └─ Qty tracked via clocking
   │  │
   │  ├─ TIER 2 LABOUR (FRT): $1,500
   │  │  ├─ Source: Maintenance pack selection
   │  │  ├─ Hours: 4.0 (fixed from maintenance pack)
   │  │  ├─ Rate: $375/job (fixed)
   │  │  └─ Charged regardless of actual time
   │  │
   │  └─ TIER 3 EXTRA HOURS: $25
   │     ├─ Calculation: (4.5 actual - 4.0 FRT) × $50/hr
   │     ├─ Only charged if actual > FRT
   │     ├─ Rate: $50/hour (workshop standard)
   │     └─ Source: Clocking data
   │
   ├─ Total before VAT: $2,325
   ├─ VAT (14%): $325.50
   ├─ TOTAL: $2,650.50
   │
   ├─ Generate documents:
   │  ├─ Invoice PDF (with time breakdown)
   │  ├─ Time summary sheet (activities logged)
   │  └─ Gate Pass (exit permit)
   │
   └─ Post to accounting

7. ACCOUNTING (Accounting Menu)
   ├─ Journal entries auto-created:
   │  ├─ DR Inventory (parts): $800
   │  ├─ CR Parts Sales: $800
   │  ├─ DR Labor Cost: $1,500
   │  ├─ DR Labor Cost (Extra): $25
   │  ├─ CR Sales: $2,325
   │  └─ DR AR / CR Sales: $2,650.50 (including VAT)
   │
   ├─ GL updated
   ├─ Technician hours recorded for payroll
   └─ KPIs updated

8. KPIs & REPORTING (KPIs Menu)
   ├─ Technician Efficiency
   │  ├─ FRT: 4.0 hours (standard)
   │  ├─ Actual: 4.5 hours
   │  ├─ Variance: +12.5% (slower than FRT)
   │  └─ Trend over 30 days
   │
   ├─ Utilization
   │  ├─ Clocked in: 4.5 hours
   │  ├─ Billable: 4.5 hours
   │  ├─ Utilization: 100%
   │  └─ Idle time: 0 hours
   │
   ├─ Profitability
   │  ├─ Gross profit: $550.50 (23.7%)
   │  ├─ Parts margin: $200 (20%)
   │  ├─ Labour margin: $350 (23%)
   │  └─ Trend: Revenue growth 15%, Cost growth 8%
   │
   └─ Overage Tracking
      ├─ Extra hours this month: 12.5
      ├─ Extra revenue: $625
      └─ Average overage per job: 0.35 hours

9. CUSTOMER PICKUP
   ├─ Receives:
   │  ├─ Invoice (with time breakdown)
   │  ├─ Time summary sheet
   │  └─ Gate pass (for security exit)
   │
   ├─ Vehicle mileage OUT recorded
   ├─ Status: completed
   └─ All data archived
```

---

## Data Structure for Clocking

```typescript
interface ClockEntry {
  id: number;
  jobId: number;
  jobNumber: string;
  technicianId: number;
  technicianName: string;
  vehiclePlate: string;
  clockInTime: string; // ISO timestamp
  clockOutTime?: string;
  totalMinutes?: number;
  activities: Activity[];
  status: 'clocked-in' | 'clocked-out' | 'paused';
  notes?: string;
  frtHours: number; // from maintenance pack
  actualHours?: number; // calculated from clock times
  overageHours?: number; // actual - FRT
  createdAt: string;
}

interface Activity {
  id: number;
  clockEntryId: number;
  type: 'labour' | 'parts' | 'diagnostic' | 'quality-check' | 'break';
  description: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  partId?: number; // if parts type
  partName?: string;
  quantity?: number;
  costPerUnit?: number;
  totalCost?: number;
}

interface TimeCharge {
  id: number;
  jobId: number;
  clockEntryId: number;
  chargeType: 'frt-labour' | 'extra-hours' | 'parts';
  hours?: number;
  rate?: number;
  totalAmount: number;
  description: string;
}
```

---

## 3-Tier Billing System

### TIER 1: PARTS
- Source: Parts used during clocking
- Cost: From Parts Inventory master price
- Quantity: Tracked via activity logging
- Calculation: SUM(quantity × unit_price) for each part

### TIER 2: LABOUR - MAINTENANCE PACK (FRT - Flat Rate Time)
- Source: Maintenance pack selected in quotation
- Hours: Predetermined (e.g., 4 hours)
- Rate: Fixed (e.g., $375 for the job)
- Calculation: Rate per package (NOT hourly)
- Key: Charged regardless of actual time worked

### TIER 3: EXTRA HOURS (Outside Maintenance Packs)
- Source: Clocking system (actual hours - FRT)
- Hours: Overage only (if actual > FRT)
- Rate: Workshop hourly rate (e.g., $50/hour)
- Calculation: (Actual Hours - FRT Hours) × Hourly Rate
- Key: Only charged if work takes longer than FRT

Example Invoice:
```
SERVICE CHARGES
├─ Parts Used              $800.00
├─ Labour (Maintenance)  $1,500.00
├─ Extra Hours (0.5 @ $50)  $25.00
├─ Subtotal             $2,325.00
├─ VAT (14%)              $325.50
└─ TOTAL                $2,650.50

TIME BREAKDOWN
├─ FRT Hours               4.0 hours
├─ Actual Hours           4.5 hours
├─ Overage                0.5 hours @ $50/hour
└─ Billable              4.5 hours
```

---

## Module Connections Map

```
APPOINTMENTS (Booking)
    ↓ Creates & assigns
    ↓ Technician + estimated duration
    ↓
CHECK-IN (Mileage capture)
    ↓ Records vehicle condition
    ↓
INSPECTION (Walk-around, quotation)
    ↓ Selects maintenance pack (FRT hours)
    ↓
IN-SERVICE KANBAN (Job card approval)
    ↓ Adds parts from Parts Inventory
    ↓ Adds labour from Maintenance Packs
    ↓
🆕 CLOCKING (Time tracking)
    ├─ Technician clocks in/out
    ├─ Logs all activities + time
    ├─ Records parts used + cost
    ├─ Calculates FRT vs actual
    ├─ Tracks overage hours
    ├─ Feeds data to multiple modules:
    │  ├─→ JOBS/QUOTATIONS (invoice calculation)
    │  ├─→ PARTS INVENTORY (stock deduction)
    │  ├─→ ACCOUNTING (journal entries)
    │  ├─→ KPIs (efficiency metrics)
    │  └─→ REPORTING (time sheets)
    ↓
JOBS/QUOTATIONS (Invoice generation)
    ├─ Receives clocking data
    ├─ Calculates: Parts + FRT + Extra Hours
    ├─ Generates invoice PDF
    └─→ Posts to ACCOUNTING
    ↓
ACCOUNTING (GL posting)
    ├─ Journal entries for:
    │  ├─ Inventory reduction
    │  ├─ Labour cost
    │  ├─ Revenue recognition
    │  └─ Technician hours (payroll)
    └─→ Dashboard updated
    ↓
KPIs (Technician metrics)
    ├─ Efficiency: FRT vs actual
    ├─ Utilization: clocked hours
    ├─ Profitability: revenue/cost
    └─ Overages: extra hours tracked
    ↓
REPORTING (Analytics)
    ├─ Time sheets by technician
    ├─ Job profitability
    ├─ Labour variance analysis
    └─ Overage trends

KEY: CLOCKING is the HUB
     All time and activity data flows through clocking
     Every other module consumes clocking data
```

---

## Implementation Roadmap

### PHASE 1: Core Clocking (CRITICAL - Week 1-2)
- [ ] Create Clocking data model in Prisma
- [ ] Build Clock In/Out UI on job card
- [ ] Activity logging interface
- [ ] Duration calculation
- [ ] FRT vs actual comparison
- [ ] Database persistence

### PHASE 2: Invoice Integration (HIGH - Week 3-4)
- [ ] Extra hours calculation logic
- [ ] 3-tier billing algorithm
- [ ] Invoice includes time breakdown
- [ ] Time summary sheet generation
- [ ] Parts cost integration with inventory

### PHASE 3: KPI & Reporting (MEDIUM - Week 5-6)
- [ ] Technician efficiency metrics
- [ ] Utilization tracking
- [ ] Profitability calculations
- [ ] Time variance reports
- [ ] KPI dashboard widgets

### PHASE 4: Advanced (LOW - Future)
- [ ] Mobile clocking app
- [ ] Offline clocking (sync later)
- [ ] Overage threshold alerts
- [ ] Predictive FRT adjustment
- [ ] Payroll integration

---

## Benefits of Integrated Clocking

✅ Real-time job tracking
✅ Accurate labour costing
✅ Extra hours properly billed
✅ Technician productivity metrics
✅ Job profitability visibility
✅ Data-driven FRT adjustments
✅ Automated invoice accuracy
✅ Payroll integration ready
✅ Complete audit trail
✅ Customer transparency (time breakdown on invoice)
