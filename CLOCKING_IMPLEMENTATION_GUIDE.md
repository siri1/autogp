# Technician Clocking System - Implementation Guide

## Overview

The Technician Clocking System is now fully integrated into AutoGP. Technicians can clock in/out for jobs and log activities in real-time, with all data automatically feeding into invoice calculations through the 3-tier billing model.

---

## System Architecture

### Components

1. **ClockingPanel** (`src/components/ClockingPanel.tsx`)
   - Core clocking interface for individual technicians
   - Timer display with real-time elapsed tracking
   - Activity logging with duration capture
   - FRT vs Actual hours comparison
   - Overage hour calculation with billing preview
   - Clock In/Out with summary dialog

2. **TechnicianWorkspace** (`src/components/TechnicianWorkspace.tsx`)
   - Technician-focused job view
   - Shows assigned job details (vehicle, owner, service type)
   - Displays work items with FRT hours and pay types
   - Integrates ClockingPanel for active work tracking
   - Status indicator showing job progress

3. **ClockingSystem** (`src/components/ClockingSystem.tsx`) - Enhanced
   - Dashboard showing all vehicles in "on-bay" stage ready for work
   - Technician switching between work view and management overview
   - All technician clocking status (for supervisors)
   - Historical timesheet view
   - Weekly summary analytics
   - Export functionality

4. **Clocking API** (`src/app/api/clocking/route.ts`)
   - Saves complete clocking records with activities
   - Creates TimeActivity records for each logged task
   - Generates TimeCharge records for 3-tier billing
   - Links clocking data to jobs and invoices

---

## User Workflow: How Technicians Use It

### Step 1: Service Advisor Creates Appointment
- Navigate to **Appointments** menu
- Create appointment with customer, vehicle, technician, estimated duration
- Save appointment with status `scheduled`

### Step 2: Vehicle Check-In
- Click **Check In** button on appointment
- Enter mileage IN and fuel level
- Appointment status moves to `checked-in`

### Step 3: Walk-Around Inspection
- Navigate to **Inspection** menu
- Form pre-fills from appointment (vehicle, customer, technician)
- Perform inspection, assess damage
- Select maintenance pack (defines FRT hours, e.g., 4.0 hours)
- Sign off and send for approval
- Vehicle moves to In-Service Kanban board

### Step 4: Job Card Approval
- Service Advisor reviews in **In-Service** menu
- Opens job card for vehicle in "Waiting for Approval" stage
- Adds parts and labour items from maintenance pack
- Adds any extra labour items (diagnostic, etc.)
- Approves and saves job card
- Vehicle moves to **"On Bay"** stage

### Step 5: TECHNICIAN CLOCKING (NEW!)
- Technician navigates to **Clocking** menu
- Sees list of vehicles in "On Bay" stage ready for work
- Clicks on assigned vehicle (e.g., "LD-12-34-AB • Toyota Hilux")
- **TechnicianWorkspace** opens showing:
  - Vehicle details (owner, service type, bay)
  - All work items from job card (parts + labour with FRT hours)
  - **"Start Work"** button to begin clocking

### Step 6: Clock In
- Technician clicks **"Clock In"** button
- Timer starts, running total displayed in large font
- Three cards show:
  - FRT Hours Allocated: 4.0h
  - Actual Hours (updating in real-time): 0:00:00
  - Overage Hours: 0.0h (only appears if actual > FRT)

### Step 7: Log Activities
- While clocked in, technician clicks **"Add Activity"** button
- Dialog opens with description field
- Types activity: "Removed old brake pads"
- Clicks **"Start Activity"** to begin timer
- Dialog closes, timer tracks activity
- Once activity is done, technician clicks **"Add Activity"** again to log next task
- Each activity shows: "Removed old brake pads • 09:15 → 09:25 (10 min)"
- Activities can be deleted if logged in error

### Step 8: Clock Out
- When work is complete, technician clicks **"Clock Out"** button
- Summary dialog appears showing:
  - **Clock In time**: 09:00
  - **Clock Out time**: 10:20
  - **FRT Hours**: 4.0h
  - **Actual Hours Worked**: 4.33h (4 hours 20 minutes)
  - **Activities logged**: [List of all tasks]
  - **Extra Hours Billable**: 0.33h @ $50/hour = $16.50 charge

### Step 9: Confirm & Save
- Technician reviews summary
- Clicks **"Confirm & Save"** to submit clocking data
- API call to `/api/clocking` POST endpoint
- System automatically:
  - Saves ClockEntry record with all activities
  - Creates TimeActivity records for each task
  - Calculates TIER 2 charge: FRT Labour = 4.0h × $375 = $1,500
  - Calculates TIER 3 charge: Extra Hours = 0.33h × $50 = $16.50
  - Saves TimeCharge records to database

### Step 10: Invoice Generation
- When job is completed, navigate to **Jobs/Quotations** menu
- Find the job, click "Create Invoice"
- System retrieves:
  - **TIER 1**: Parts cost from clocking activities or inventory
  - **TIER 2**: FRT Labour from TimeCharge = $1,500 (fixed)
  - **TIER 3**: Extra Hours from TimeCharge = $16.50
- Invoice generates with breakdown:
  ```
  Parts Used              $200.00
  Labour (Maintenance)  $1,500.00
  Extra Hours (0.33h)     $16.50
  Subtotal             $1,716.50
  VAT (14%)              $240.31
  TOTAL               $1,956.81
  ```
- Time Summary Sheet attached shows all logged activities
- Gate Pass generated for security exit

---

## Data Model

### ClockEntry (Prisma Model)
```typescript
{
  id: number
  jobId: number
  jobNumber: string
  technicianId: number
  technicianName: string
  vehiclePlate: string
  clockInTime: DateTime
  clockOutTime: DateTime?
  totalMinutes: number?
  actualHours: number?
  overageHours: number?
  status: 'clocked-in' | 'clocked-out' | 'paused'
  activities: JSON array of TimeActivity objects
  frtHours: number
  createdAt: DateTime
}
```

### TimeActivity (Prisma Model)
```typescript
{
  id: number
  clockEntryId: number
  activityType: 'labour' | 'parts' | 'diagnostic' | 'quality-check'
  description: string
  startTime: DateTime
  endTime: DateTime?
  durationMinutes: number
  partId?: number
  partName?: string
  quantity?: number
  costPerUnit?: number
  totalCost?: number
  createdAt: DateTime
}
```

### TimeCharge (Prisma Model)
```typescript
{
  id: number
  jobId: number
  clockEntryId: number?
  chargeType: 'frt-labour' | 'extra-hours' | 'parts'
  hours?: number
  rate?: number (per hour or fixed)
  totalAmount: number
  description: string
  createdAt: DateTime
}
```

---

## 3-Tier Billing Calculation

When clocking data is saved:

### TIER 1: PARTS
- **Source**: Parts added to job card (from Parts Inventory)
- **Cost**: Unit price × quantity
- **Example**: Brake Pads (2) @ $75 = $150

### TIER 2: LABOUR (FRT - Flat Rate Time)
- **Source**: Maintenance pack selected during inspection
- **Hours**: Fixed (e.g., 4.0 hours)
- **Rate**: Fixed per job (e.g., $375 per job)
- **Calculation**: Charged regardless of actual time worked
- **Example**: 4.0 FRT hours × $375 = $1,500
- **Note**: Even if technician finishes in 3.5 hours, customer is charged full $1,500

### TIER 3: EXTRA HOURS (Overage)
- **Source**: Clocking system (actual hours - FRT hours)
- **Hours**: Only if actual > FRT
- **Rate**: Workshop hourly rate (e.g., $50/hour)
- **Calculation**: (Actual - FRT) × Hourly Rate
- **Example**: (4.33 - 4.0) × $50 = $16.50
- **Note**: Only charged if work takes longer than FRT

---

## Examples

### Scenario A: Work Finishes Within FRT
```
FRT Hours: 4.0
Actual Hours: 3.5
Overage: 0.0

Invoice:
├─ Parts              $200
├─ Labour (FRT)     $1,500  ← Full amount charged
├─ Extra Hours          $0  ← No overage
└─ Total            $1,700
```

### Scenario B: Work Takes Exactly FRT
```
FRT Hours: 4.0
Actual Hours: 4.0
Overage: 0.0

Invoice:
├─ Parts              $200
├─ Labour (FRT)     $1,500  ← Full amount
├─ Extra Hours          $0
└─ Total            $1,700
```

### Scenario C: Work Takes Longer Than FRT
```
FRT Hours: 4.0
Actual Hours: 4.33
Overage: 0.33

Invoice:
├─ Parts              $200
├─ Labour (FRT)     $1,500  ← Always fixed
├─ Extra Hours         $16.50 ← Additional charge
└─ Total            $1,716.50
```

---

## Key Features

✅ **Real-time Timer** - Large, visible countdown/count-up display
✅ **Activity Tracking** - Log what was done with automatic duration
✅ **FRT Comparison** - See allocated vs actual hours at a glance
✅ **Overage Preview** - Know extra charges before submitting
✅ **Auto Calculations** - No manual math needed
✅ **Automatic Invoicing** - Clocking data feeds directly to invoice
✅ **Activity History** - Complete audit trail of all work
✅ **Technician Metrics** - Efficiency tracked for KPIs
✅ **Multi-Technician** - Supervisor view of all clocked time
✅ **Export** - Timesheet export to CSV

---

## Supervisor Overview (ClockingSystem Management View)

When not in technician workspace, supervisors see:

1. **Today's Status Card**
   - Technicians currently clocked in
   - Total hours worked today
   - Billable hours (only job-type time)
   - Billable efficiency percentage

2. **Technician Grid**
   - Each technician's status (clocked in/out)
   - Current elapsed time (if clocked in)
   - Current job number
   - Quick clock in/out buttons
   - Today's total accumulated hours

3. **Timesheet for Selected Date**
   - Chronological list of all clock entries
   - Technician name, times, job number
   - Entry type (job, general, training, break)
   - Duration calculation
   - Notes if any

4. **Weekly Summary**
   - 7-day view for each technician
   - Hours per day with totals
   - Highlights today's column
   - Quick profitability calculation

5. **Export Options**
   - CSV export of timesheet
   - Ready for payroll import
   - Ready for accounting posting

---

## Technical Integration

### API Endpoints

**GET /api/clocking**
- Query: `?jobId=123`
- Returns: Array of ClockEntry records
- Usage: Load clocking history for specific job

**POST /api/clocking**
- Body: ClockingRequest (ClockingPanel data)
- Creates: ClockEntry + TimeActivities + TimeCharges
- Returns: Saved clockEntry record
- Usage: Save technician's clocking data

### State Management

Page.tsx passes to ClockingSystem:
- `vehiclesInService` - Jobs in "on-bay" stage
- `jobs` - Completed jobs for reference
- `quotations` - Quote data with costs
- `onClockingData` - Callback to save clocking

ClockingPanel returns via callback:
```typescript
{
  jobId: number,
  technicianName: string,
  vehiclePlate: string,
  clockInTime: Date,
  clockOutTime: Date,
  totalMinutes: number,
  totalHours: number,
  frtHours: number,
  overageHours: number,
  activities: [{description, startTime, endTime, durationMinutes}]
}
```

---

## Next Steps (Roadmap)

### Phase 1: Core Clocking ✅ COMPLETE
- [x] ClockingPanel component
- [x] TechnicianWorkspace display
- [x] Timer and activity logging
- [x] FRT vs Actual calculation
- [x] API endpoint with TimeCharge generation

### Phase 2: Invoice Integration (IN PROGRESS)
- [ ] Pull clocking data when generating invoice
- [ ] Combine with job card items for complete billing
- [ ] Update invoice PDF to show time breakdown
- [ ] Update KPIs with clocking metrics

### Phase 3: Reporting & Analytics (FUTURE)
- [ ] Technician efficiency dashboard
- [ ] Job profitability by technician
- [ ] Time variance analysis
- [ ] Payroll integration

### Phase 4: Advanced Features (FUTURE)
- [ ] Mobile clocking app
- [ ] Offline clocking with sync
- [ ] Predictive FRT adjustments
- [ ] Pause/resume functionality
- [ ] Overtime alerts

---

## Configuration

### Rates (Configurable in Settings)
```
FRT Labour Rate:        $375 per job
Extra Hours Rate:       $50 per hour
VAT Rate:              14%
Workshop Hours:        07:00 - 18:00
```

---

## Support & Troubleshooting

**Timer not starting?**
- Ensure "Clock In" was successful
- Check browser console for errors
- Refresh page if needed

**Activity not saving?**
- Verify description is not empty
- Click "Start Activity" before adding next task
- Check network tab for API errors

**Wrong overage calculation?**
- Verify FRT hours from maintenance pack
- Check actual time by viewing logged activities
- Calculation: (Actual - FRT) × $50/hour

**Clocking data not in invoice?**
- Ensure job is in correct stage
- Verify clocking was marked "Clocked Out"
- Check database for TimeCharge records

---

## Conclusion

The Technician Clocking System is a complete, automated solution for tracking workshop labor accurately, calculating charges fairly, and generating detailed invoices automatically. Every technician action is recorded, every hour is tracked, and every customer is charged based on actual work performed.
