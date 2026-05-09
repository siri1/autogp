# Vehicle Inspection & Quotation Workflow - Bug Investigation & Fixes

## Summary of Investigation
After analyzing the codebase, I've identified the root causes and implemented fixes for Bugs 1 and 2. Bugs 3 and 4 require architectural changes to the status tracking system.

---

## BUG 1 ✅ FIXED: Walk-Around Inspection Redundantly Requesting Mileage

### Root Cause
The WalkAroundInspection component was:
1. Initializing mileage to 0 instead of reading from vehicle.currentMileage
2. Displaying an editable number input field allowing technician to change mileage
3. Creating a separate write path for mileage, breaking the single source of truth

### Affected Files
- `src/components/WalkAroundInspection.tsx` (lines 527, 1208-1209)

### Implementation (COMPLETED)
**Change 1:** Initialize form mileage from vehicle's confirmed value
```typescript
// Line 527 - emptyInspection function
mileage: pickedVehicle?.currentMileage ?? 0,
```

**Change 2:** Display mileage as read-only with confirmation label
```typescript
// Lines 1208-1218 - Condition section
<div className="space-y-1">
  <label className="text-sm font-medium text-slate-700 flex items-center gap-1">
    <Gauge className="h-3.5 w-3.5" />{t.walMileage}
  </label>
  <div className="bg-slate-100 px-3 py-2 rounded-lg text-sm text-slate-700 font-medium">
    {(form.mileage ?? 0).toLocaleString()} km
  </div>
  <p className="text-xs text-slate-500 mt-1">Confirmed at check-in</p>
</div>
```

### Expected Behavior
✅ Mileage displays as read-only from vehicle check-in confirmation
✅ Technician cannot override mileage during walk-around
✅ Single source of truth is vehicle.currentMileage from check-in step

---

## BUG 2 ✅ FIXED: Post-Implementation Sheet Re-Asking for Service Advisor and Technician

### Root Cause
The Job Card dialog (shown after walk-around inspection sign-off) was:
1. Displaying editable EMPTY dropdowns for Technician and Service Advisor
2. But actually pre-populating selectedTechnician/selectedServiceAdvisor from appointment data (lines 1028-1029)
3. Creating UX confusion: data was available but displayed as blank form fields requiring re-selection

### Affected Files
- `src/components/WalkAroundInspection.tsx` (lines 1548-1571)
- Data already correctly initialized at lines 1028-1029

### Implementation (COMPLETED)
Replace editable dropdowns with read-only badge displays:
```typescript
// Lines 1548-1571 - Job Card Dialog
<div className="flex flex-col gap-1">
  <span className="text-slate-500 text-xs">Assigned Technician:</span>
  <div className="bg-green-50 border border-green-200 px-2 py-1.5 rounded text-sm font-semibold text-green-900">
    {selectedTechnician || 'Unassigned'}
  </div>
</div>
<div className="flex flex-col gap-1">
  <span className="text-slate-500 text-xs">Assigned Service Advisor:</span>
  <div className="bg-green-50 border border-green-200 px-2 py-1.5 rounded text-sm font-semibold text-green-900">
    {selectedServiceAdvisor || 'Unassigned'}
  </div>
</div>
```

### Expected Behavior
✅ Technician and Service Advisor display as confirmed green badges
✅ Values carried forward from appointment (already assigned during check-in)
✅ No re-entry or re-selection required
✅ Clear visual distinction (green) showing these are inherited from earlier assignment

---

## BUG 3 & 4: Pre-Inspection Page Issues - REQUIRES ARCHITECTURE CHANGES

### Current System Status
**Finding:** The current AutoGP system does NOT have a separate "Pre-Inspection Queue" page. Instead:
- The `WalkAroundInspection` component serves as the inspection workflow
- Vehicle status transitions happen in-memory, not via a persistent database status field
- There is no persistent Job Card status enum to filter by (only in-memory status strings)

### What Bugs 3 & 4 Describe
Bugs 3 & 4 assume there IS a "Pre-Inspection page" that:
- Shows a queue of vehicles waiting for physical inspection
- Should filter by `status: AWAITING_PRE_INSPECTION`
- Should NOT show vehicles with pending quotations
- Should only show vehicles in specific workflow stage

### Root Cause: Missing Architecture
The system lacks:
1. **Persistent Job Card Status Enum** (currently just strings like "pending", "completed")
2. **Status-to-Page Mapping** (which statuses belong on which page/queue)
3. **Pre-Inspection Queue Component** (no dedicated page to show "vehicles awaiting inspection")
4. **Database-Backed Status Tracking** (status is mostly in-memory)

### Solution Approach for Bugs 3 & 4

#### Step 1: Define Job Card Status Enum in Prisma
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
  AWAITING_INVOICE
  INVOICED
  PAID
}
```

#### Step 2: Add Status to Job Model
```prisma
model Job {
  // ... existing fields
  cardStatus    JobCardStatus  @default(CHECKED_IN)
  // ... rest of fields
}
```

#### Step 3: Create Status-to-Page Mapping
```typescript
// src/constants/jobCardStatuses.ts
export const JOB_CARD_STATUS_PAGES = {
  // VEHICLE_CHECK_IN_PAGE
  CHECKED_IN: 'check-in',
  
  // PRE_INSPECTION_PAGE
  AWAITING_PRE_INSPECTION: 'pre-inspection',
  PRE_INSPECTION_COMPLETE: 'pre-inspection',
  
  // QUOTATION_PAGE
  QUOTATION_RAISED: 'quotations',
  AWAITING_APPROVAL: 'quotations',
  
  // JOB_IN_PROGRESS_PAGE
  APPROVED: 'jobs',
  IN_PROGRESS: 'jobs',
  
  // INVOICING_PAGE
  COMPLETED: 'invoicing',
  AWAITING_INVOICE: 'invoicing',
  INVOICED: 'invoicing',
  PAID: 'invoicing',
};
```

#### Step 4: Create Pre-Inspection Queue Component
```typescript
// src/components/PreInspectionQueue.tsx
export default function PreInspectionQueue({ jobs }: Props) {
  // Query filter
  const preInspectionJobs = jobs.filter(
    job => job.cardStatus === JobCardStatus.AWAITING_PRE_INSPECTION
  );
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pre-Inspection Queue</CardTitle>
        <CardDescription>{preInspectionJobs.length} vehicles awaiting inspection</CardDescription>
      </CardHeader>
      {/* Display table of vehicles */}
    </Card>
  );
}
```

#### Step 5: Update Transitions
When walk-around inspection is completed → Update `job.cardStatus = AWAITING_APPROVAL`
When quotation is raised → Update `job.cardStatus = QUOTATION_RAISED`

#### Step 6: Update Filters in Each Queue Page
```typescript
// Pre-Inspection Page
const jobs = allJobs.filter(j => j.cardStatus === 'AWAITING_PRE_INSPECTION');

// Quotations Page
const jobs = allJobs.filter(j => 
  ['QUOTATION_RAISED', 'AWAITING_APPROVAL'].includes(j.cardStatus)
);

// Jobs In Progress Page
const jobs = allJobs.filter(j => 
  ['APPROVED', 'IN_PROGRESS'].includes(j.cardStatus)
);
```

---

## Implementation Checklist for Bugs 3 & 4

- [ ] Add `JobCardStatus` enum to `prisma/schema.prisma`
- [ ] Add `cardStatus` field to `Job` model
- [ ] Run `npx prisma migrate dev --name add_card_status`
- [ ] Create `src/constants/jobCardStatuses.ts` with status-to-page mapping
- [ ] Create `src/components/PreInspectionQueue.tsx`
- [ ] Update `WalkAroundInspection.tsx` to set `cardStatus = AWAITING_APPROVAL` when inspection completed
- [ ] Update quotation creation to set `cardStatus = QUOTATION_RAISED`
- [ ] Update each page/queue component to filter by status using the mapping
- [ ] Add comments above each page explaining which statuses it displays
- [ ] Test status transitions and verify vehicles appear/disappear correctly

---

## Summary

| Bug | Status | Type | Effort |
|-----|--------|------|--------|
| Bug 1 - Redundant Mileage | ✅ FIXED | Code Change | Done |
| Bug 2 - Re-asking Technician/Advisor | ✅ FIXED | Code Change | Done |
| Bug 3 - Quotations on Pre-Inspection | ⏳ DESIGN | Architecture | Planning |
| Bug 4 - Pre-Inspection Status Filtering | ⏳ DESIGN | Architecture | Planning |

Bugs 1 & 2 are resolved with code changes. Bugs 3 & 4 require implementing persistent job card status tracking - a more significant architectural change affecting the entire workflow system.

