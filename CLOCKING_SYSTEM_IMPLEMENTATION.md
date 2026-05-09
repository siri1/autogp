# CLOCKING SYSTEM - COMPLETE IMPLEMENTATION GUIDE

## Executive Summary

The AutoGP clocking system is the **central hub** that connects all workshop operations. Every job flows through clocking, which captures:
- ✅ Time worked (start/stop timestamps)
- ✅ Activities performed (with time per activity)
- ✅ Parts used (with cost from inventory)
- ✅ FRT vs actual hours comparison
- ✅ Extra hours (billable overage)

This data feeds into invoicing, KPIs, accounting, and reporting.

---

## Complete App Flow with Clocking Integration

```
┌─────────────────────────────────────────────────────────────┐
│                  CUSTOMER APPOINTMENT                        │
│              (Appointments Menu)                             │
│  • Select customer & vehicle                                 │
│  • Assign technician                                         │
│  • Set estimated duration                                    │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│                  VEHICLE CHECK-IN                            │
│              (Appointments Menu)                             │
│  • Mileage IN: 45,230 km                                     │
│  • Fuel Level: 1/2 tank                                      │
│  • Condition: Normal                                         │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│              WALK-AROUND INSPECTION                          │
│               (Inspection Menu)                              │
│  • Damage zones marked                                       │
│  • Maintenance pack selected (4 FRT hours)                   │
│  • Quotation generated: $1,500                               │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│           JOB CARD APPROVAL (Kanban)                         │
│          (In-Service Menu)                                   │
│  • Parts selected: Brake pads, oil                           │
│  • Labour packs: 4 FRT hours ($1,500)                        │
│  • Extra labour: Diagnostic (hourly)                         │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼ TECHNICIAN READY TO WORK
┌─────────────────────────────────────────────────────────────┐
│          🆕 TECHNICIAN CLOCKING SYSTEM                       │
│            (NEW Clocking Menu)                               │
│                                                              │
│  CLOCK IN: 09:00 AM ─────────────────────────────────────   │
│  ├─ Job: JOB-2026-001                                        │
│  ├─ Technician: Mike Rodriguez                               │
│  ├─ Vehicle: ABC-123 (BMW X5)                                │
│  ├─ FRT Hours Available: 4.0                                 │
│  └─ Timer: 00:00:00 (running)                                │
│                                                              │
│  ACTIVITY LOG (during work):                                 │
│  ├─ 09:05 "Removed old brake pads" → 10 min ⏱              │
│  ├─ 09:15 "Installed new pads" → 15 min ⏱                  │
│  │   Part Used: Brake Pads #BP-001 qty 2 → $150             │
│  ├─ 09:30 "Tested brakes" → 5 min ⏱                        │
│  ├─ 09:35 "Oil change started" → 20 min ⏱                  │
│  │   Part Used: Engine Oil 5L #EO-500 qty 1 → $50           │
│  ├─ 09:55 "Checked all fluids" → 10 min ⏱                  │
│  ├─ 10:05 "Quality check & test drive" → 15 min ⏱          │
│  └─ 10:20 "Final inspection" → 5 min ⏱                     │
│                                                              │
│  RUNNING TOTALS:                                             │
│  ├─ Time Clocked: 1 hour 20 minutes                          │
│  ├─ Parts Used Cost: $200                                    │
│  └─ Status: CLOCKED IN                                       │
│                                                              │
│  CLOCK OUT: 1:20 PM ──────────────────────────────────────  │
│  ├─ Total Time: 4 hours 20 minutes                           │
│  ├─ FRT Hours: 4.0 hours                                     │
│  ├─ Actual Hours: 4.33 hours (4 hrs 20 min)                 │
│  ├─ Overage Hours: 0.33 hours (20 minutes)                  │
│  ├─ Parts Used: $200                                         │
│  └─ Status: CLOCKED OUT                                      │
│                                                              │
└────────────────┬────────────────────────────────────────────┘
                 │ (Clocking data flows to downstream modules)
                 ▼
┌─────────────────────────────────────────────────────────────┐
│           INVOICE GENERATION & CALCULATION                   │
│          (Jobs/Quotations Menu)                              │
│                                                              │
│  CHARGE CALCULATION (3-TIER MODEL):                          │
│                                                              │
│  TIER 1: PARTS ────────────────────────────────────────────  │
│  ├─ Source: Clocking activities                              │
│  ├─ Brake Pads (2)      $150                                 │
│  ├─ Engine Oil (1)       $50                                 │
│  └─ SUBTOTAL            $200                                 │
│                                                              │
│  TIER 2: LABOUR - MAINTENANCE PACK (FRT) ──────────────────  │
│  ├─ Source: Maintenance pack selection                       │
│  ├─ FRT Hours: 4.0                                           │
│  ├─ Rate: Fixed $375/job                                     │
│  └─ TOTAL            $1,500  ← FIXED, regardless of time     │
│                                                              │
│  TIER 3: EXTRA HOURS (OVERAGE) ───────────────────────────  │
│  ├─ Source: Clocking system                                  │
│  ├─ Calculation: (4.33 - 4.0) × $50/hr                       │
│  ├─ 0.33 hours @ $50/hr                                      │
│  └─ TOTAL             $16.50  ← ONLY if actual > FRT         │
│                                                              │
│  INVOICE TOTALS:                                             │
│  ├─ Parts                     $200.00                        │
│  ├─ Labour (Maintenance)    $1,500.00                        │
│  ├─ Extra Hours              $16.50                          │
│  ├─ Subtotal               $1,716.50                         │
│  ├─ VAT (14%)               $240.31                          │
│  └─ TOTAL                 $1,956.81                          │
│                                                              │
│  TIME SUMMARY SHEET:                                         │
│  ├─ FRT Hours Allotted    4.0 hours                          │
│  ├─ Actual Hours Worked   4.33 hours                         │
│  ├─ Overage Hours         0.33 hours                         │
│  ├─ Hourly Overage Rate   $50/hour                           │
│  └─ Activities (detailed breakdown attached)                 │
│                                                              │
│  DOCUMENTS GENERATED:                                        │
│  ├─ Invoice PDF (with clocking breakdown)                    │
│  ├─ Time Summary Sheet (activities logged)                   │
│  └─ Gate Pass (for security exit)                            │
│                                                              │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│            ACCOUNTING & GL POSTING                           │
│           (Accounting Menu)                                  │
│                                                              │
│  JOURNAL ENTRIES (from clocking data):                       │
│  ├─ DR Inventory - Parts          $200.00                    │
│  │  CR Parts Sales (COGS)                    $200.00         │
│  ├─ DR Labour Expense - FRT     $1,500.00                    │
│  │  CR Service Revenue                     $1,500.00         │
│  ├─ DR Labour Expense - Extra      $16.50                    │
│  │  CR Service Revenue                       $16.50          │
│  ├─ DR Accounts Receivable       $1,716.50                   │
│  │  CR Service Revenue (with VAT)                            │
│  └─ VAT line entries posted                                  │
│                                                              │
│  TECHNICIAN HOURS RECORDED (for payroll):                    │
│  ├─ Tech: Mike Rodriguez                                     │
│  ├─ Date: 2026-05-02                                         │
│  ├─ Job: JOB-2026-001                                        │
│  ├─ Hours Worked: 4.33 hours                                 │
│  ├─ Hourly Rate: $30/hour                                    │
│  ├─ Labor Cost: $129.90                                      │
│  └─ Billable Hours: 4.33                                     │
│                                                              │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│         KPIs & PERFORMANCE METRICS                           │
│            (KPIs Menu)                                       │
│                                                              │
│  TECHNICIAN EFFICIENCY:                                      │
│  ├─ FRT Standard:       4.0 hours                            │
│  ├─ Actual Worked:      4.33 hours                           │
│  ├─ Variance:           +8.3% (slower than FRT)              │
│  ├─ Efficiency Score:   92/100                               │
│  └─ Trend: [Graph showing 30-day variance]                   │
│                                                              │
│  UTILIZATION:                                                │
│  ├─ Total Clocked: 4.33 hours                                │
│  ├─ Billable: 4.33 hours                                     │
│  ├─ Utilization Rate: 100%                                   │
│  └─ Idle Time: 0 hours                                       │
│                                                              │
│  PROFITABILITY:                                              │
│  ├─ Revenue: $1,716.50                                       │
│  ├─ Parts Cost: $200.00 (margin 20%)                         │
│  ├─ Labour Cost: $129.90                                     │
│  ├─ Gross Profit: $1,386.60                                  │
│  ├─ Gross Margin: 80.8%                                      │
│  └─ ROI: Excellent                                           │
│                                                              │
│  OVERAGE TRACKING:                                           │
│  ├─ Extra Hours This Month: 2.5 hours                        │
│  ├─ Extra Revenue Generated: $125                            │
│  ├─ Average Overage/Job: 0.25 hours                          │
│  └─ Trend: Decreasing (improving)                            │
│                                                              │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│           CUSTOMER PICKUP                                    │
│           (Job Completion)                                   │
│                                                              │
│  CUSTOMER RECEIVES:                                          │
│  ├─ Invoice PDF                                              │
│  │  ├─ Parts: $200.00                                        │
│  │  ├─ Labour: $1,500.00                                     │
│  │  ├─ Extra Hours: $16.50                                   │
│  │  ├─ VAT: $240.31                                          │
│  │  └─ Total: $1,956.81                                      │
│  │                                                           │
│  ├─ Time Summary Sheet                                       │
│  │  ├─ FRT Hours: 4.0                                        │
│  │  ├─ Actual Hours: 4.33                                    │
│  │  ├─ Overage: 0.33 hrs @ $50                               │
│  │  └─ Activity breakdown (what was done & when)             │
│  │                                                           │
│  ├─ Gate Pass (for security)                                 │
│  │  ├─ Gate Pass #: GP-2026-00001                            │
│  │  ├─ Vehicle: ABC-123 (BMW X5)                             │
│  │  ├─ Customer: John Smith                                  │
│  │  ├─ Invoice #: INV-2026-001                               │
│  │  └─ "Present to security guard at exit"                   │
│  │                                                           │
│  └─ Mileage Out: 45,310 km (80 km driven during service)     │
│                                                              │
│  STATUS: COMPLETED ✅                                        │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Module Connections Through Clocking

```
APPOINTMENTS ──→ Creates booking, assigns technician
                └──→ Clocking: Define FRT hours from appointment duration

CHECK-IN ──→ Records mileage in
          └──→ Clocking: Starting point for job

INSPECTION ──→ Selects maintenance pack
            └──→ Clocking: FRT hours locked in from package

IN-SERVICE ──→ Approves job items
           └──→ Clocking: Part list ready to track

🆕 CLOCKING ──→ CENTER HUB
  ├────────→ Records all activities & time
  ├────────→ Tracks parts used with cost
  ├────────→ Calculates FRT vs actual hours
  ├────────→ Determines overage hours
  └────────→ Feeds data to all downstream modules

JOBS/QUOTATIONS ←── Receives clocking data
                ├─ Parts cost from inventory
                ├─ FRT labour cost (fixed)
                ├─ Extra hours cost (calculated)
                └─ Generates invoice with breakdown

PARTS INVENTORY ←─ Parts usage tracked
              ├─ Stock deducted
              └─ Cost pulled for invoice

ACCOUNTING ←─── Receives complete job cost breakdown
            ├─ Creates journal entries
            ├─ Posts GL entries
            └─ Records technician hours

KPIs ←────── Receives clocking metrics
         ├─ Efficiency (FRT vs actual)
         ├─ Utilization (clocked hours)
         ├─ Profitability (revenue/cost)
         └─ Overage tracking

REPORTING ←─ Generates from clocking data
          ├─ Time sheets
          ├─ Job profitability
          └─ Labour variance

CUSTOMER ←─ Receives invoice with time breakdown
        └─ Sees what was done & how long it took
```

---

## 3-Tier Billing in Action

```
SAME JOB, DIFFERENT SCENARIOS:

SCENARIO A: Work finishes within FRT
├─ FRT Hours: 4.0
├─ Actual Hours: 3.5 (finished early)
├─ Overage Hours: 0.0 (no extra charge)
└─ INVOICE: Parts + FRT Labour (Fixed) + $0 extra

SCENARIO B: Work takes exactly FRT time
├─ FRT Hours: 4.0
├─ Actual Hours: 4.0 (perfect match)
├─ Overage Hours: 0.0 (no extra charge)
└─ INVOICE: Parts + FRT Labour (Fixed) + $0 extra

SCENARIO C: Work takes more than FRT
├─ FRT Hours: 4.0
├─ Actual Hours: 4.33 (20 min over)
├─ Overage Hours: 0.33 @ $50/hr = $16.50
└─ INVOICE: Parts + FRT Labour (Fixed) + $16.50 extra

SCENARIO D: Major overage
├─ FRT Hours: 4.0
├─ Actual Hours: 6.0 (2 hours over)
├─ Overage Hours: 2.0 @ $50/hr = $100
└─ INVOICE: Parts + FRT Labour (Fixed) + $100 extra
```

---

## Data Model (Prisma Schema)

Three new models added:

1. **ClockEntry** - Main clocking record per job
2. **TimeActivity** - Individual activities logged during clocking
3. **TimeCharge** - Final charges calculated from clocking

All feed into Job → Invoice → Accounting

---

## Implementation Status

✅ **COMPLETED:**
- Prisma schema with 3 new clocking models
- Clocking API endpoint (GET & POST)
- Comprehensive workflow documentation
- Module integration mapping
- 3-tier billing logic

🔲 **NEXT STEPS:**
- Build Clock In/Out UI on job card
- Activity logging interface
- Time display & calculations
- Invoice integration with clocking data
- KPI dashboard updates
- Reporting views

---

## Key Benefits

✅ **Real-time visibility** - See what technicians are doing right now
✅ **Accurate invoicing** - Customers charged based on actual work done
✅ **Extra hours billed** - Work beyond FRT generates additional revenue
✅ **Technician metrics** - See who's efficient vs who takes longer
✅ **Job profitability** - Know exactly which jobs make money
✅ **Payroll data** - Ready for technician pay calculations
✅ **Audit trail** - Complete record of all work activities
✅ **Customer transparency** - Invoice shows exactly what was done

---

## Complete App Now Flows As:

```
Appointment → Check-In → Inspection → Job Approval → CLOCKING → Invoice → Accounting → KPIs → Customer
                                                          ↑
                        (Time, activities, parts, costs tracked here)
```

Every module depends on clocking data for accurate calculations and reporting.
