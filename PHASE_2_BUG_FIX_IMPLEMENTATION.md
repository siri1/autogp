# Phase 2: Bug Fixes - Completed Jobs Not Appearing & Read-Only Mode

## Overview

**Bug 2**: Completed jobs don't appear in invoicing queue  
**Bug 3**: Can't open completed job cards for review

Both bugs stem from the same root cause: jobs exist in sample data but don't persist to database, and completed jobs need a read-only view mode.

---

## Bug 2: Completed Jobs Not Appearing in Invoicing Queue

### Root Cause

When VehiclesInService marks a job as "completed" (via `handleCompletionReviewApprove`), the change:
- ✅ Updates the job in `SAMPLE_JOBS` (QuotationsJobs local state)
- ❌ Never persists to database
- ❌ So `/api/jobs/ready-for-invoicing` query returns nothing (DB has no completed jobs)

**Data Flow Currently:**
```
VehiclesInService.handleCompletionReviewApprove()
  ↓
  Props callback: onJobCompleted(job) [passed from page.tsx]
  ↓
  QuotationsJobs: setJobs() updates local SAMPLE_JOBS
  ↓
  ❌ Database never updated
  ↓
  CustomerInvoicing queries /api/jobs/ready-for-invoicing
  ↓
  ❌ Returns empty (database has no completed, uninvoiced jobs)
```

### Solution: Persist Job Completion to Database

**New API Route: `POST /api/jobs/[id]/status`**

This endpoint atomically updates a job's status and actualCompletionDate.

**Implementation:**

Create `src/app/api/jobs/[id]/status/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  
  try {
    const { id } = await params;
    const { status } = await req.json();
    const prisma = createPrisma();

    // Only allow status updates to 'completed'
    if (status !== 'completed') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invalid status. Only "completed" is supported.' },
        { status: 400 }
      );
    }

    // Update job status and set completion date
    const job = await prisma.job.update({
      where: { id: parseInt(id) },
      data: {
        status: 'completed',
        actualCompletionDate: new Date().toISOString().split('T')[0]
      }
    });

    await prisma.$disconnect();
    return NextResponse.json(job, { status: 200 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job status update error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
```

### Update VehiclesInService Component

**In `handleCompletionReviewApprove` function:**

Find this section (around line 357):
```typescript
const handleCompletionReviewApprove = (notes: string) => {
  // ... existing code ...
  const buildCompletionData = () => {
    const matchingJob = jobs?.find(j => j.jobNumber === reviewVehicle.jobNumber);
    // ... builds completion data ...
  };
  
  // Then updates job
  onJobCompleted?.(completionData);
};
```

**Replace with:**

```typescript
const handleCompletionReviewApprove = async (notes: string) => {
  if (!reviewVehicle) return;
  
  const matchingJob = jobs?.find(j => j.jobNumber === reviewVehicle.jobNumber);
  if (!matchingJob) {
    console.error('Job not found');
    return;
  }

  try {
    // 1. Persist to database
    const response = await fetch(`/api/jobs/${matchingJob.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update job status');
    }

    const updatedJob = await response.json();

    // 2. Build completion data for local state update
    const totalActualHours = matchingJob?.items && Array.isArray(matchingJob.items)
      ? matchingJob.items
          .filter((item: any) => item.isLabor)
          .reduce((sum: number, item: any) => sum + (item.estimatedHours || 0), 0)
      : 0;

    const totalFrtHours = matchingJob?.items && Array.isArray(matchingJob.items)
      ? matchingJob.items
          .filter((item: any) => item.isLabor)
          .reduce((sum: number, item: any) => sum + (item.estimatedHours || 0) * 1.15, 0)
      : 0;

    const completionData = {
      ...updatedJob,
      dateCompleted: new Date().toISOString().split('T')[0],
      hoursWorked: totalActualHours || 3.5,
      frtHours: totalFrtHours || 4.0,
      invoiceNumber: `INV-${reviewVehicle.jobNumber.replace('JOB-', '')}`,
      invoiceTotal: matchingJob?.total || 1956.81,
      paymentStatus: 'pending',
      notes: notes || reviewVehicle.notes,
    };

    // 3. Update local state
    onJobCompleted?.(completionData);

    // 4. Close dialog
    setShowCompletionReview(false);
    setReviewVehicle(null);
  } catch (err) {
    console.error('Error completing job:', err);
    alert(`Failed to complete job: ${err instanceof Error ? err.message : 'Unknown error'}`);
  }
};
```

**Key changes:**
- Added `async/await`
- Call `/api/jobs/[id]/status` before updating local state
- Database persistence happens first (single source of truth)
- Local state update follows (for immediate UI feedback)
- Error handling with user feedback

---

## Bug 3: Cannot Open Completed Job Cards in Read-Only Mode

### Root Cause

The job dialog doesn't prevent opening completed jobs, but also doesn't provide:
- Visual indicator that it's read-only
- Hide edit/add/delete buttons
- Clear explanation to user

### Solution: Add Read-Only Mode Badge and Hide Edit Controls

**In `src/components/QuotationsJobs.tsx`:**

**1. Find the Job Dialog section (around line 800+)**

Add read-only logic:
```typescript
// Add near job dialog state
const isJobReadOnly = selectedJob?.status === 'completed' || selectedJob?.status === 'invoiced';
```

**2. Update the job dialog JSX:**

Find:
```typescript
return (
  <Dialog open={showJobDialog} onOpenChange={setShowJobDialog}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Job Card Details</DialogTitle>
      </DialogHeader>
```

Replace with:
```typescript
return (
  <Dialog open={showJobDialog} onOpenChange={setShowJobDialog}>
    <DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <DialogTitle>Job Card Details</DialogTitle>
          </div>
          {isJobReadOnly && (
            <Badge className="bg-amber-100 text-amber-800 whitespace-nowrap">
              Read-Only
            </Badge>
          )}
        </div>
        
        {isJobReadOnly && (
          <div className="bg-amber-50 border border-amber-200 rounded p-3 text-sm text-amber-900 mt-3">
            <strong>⚠️ Completed Job</strong>
            <p className="mt-1">
              This job has been completed and cannot be edited. 
              {selectedJob?.status === 'invoiced' ? ' It has been invoiced.' : ''}
            </p>
          </div>
        )}
      </DialogHeader>
```

**3. Hide edit buttons for parts:**

Find the parts list section with "Add Parts" button:
```typescript
{jobItems.length > 0 ? (
  <div className="space-y-2">
    {jobItems.map(item => (
      <div key={item.id} className="flex justify-between items-center p-2 bg-slate-50 rounded">
        {/* item display */}
        <Button size="sm" variant="ghost" onClick={() => removeJobItem(item.id)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ))}
  </div>
) : (
  <p className="text-slate-500 text-sm">No parts added</p>
)}

<Button onClick={() => setShowJobPartsPicker(true)} size="sm">
  Add Parts
</Button>
```

Replace with:
```typescript
{jobItems.length > 0 ? (
  <div className="space-y-2">
    {jobItems.map(item => (
      <div 
        key={item.id} 
        className={`flex justify-between items-center p-2 rounded ${
          isJobReadOnly ? 'bg-slate-50' : 'bg-slate-50 hover:bg-slate-100'
        }`}
      >
        <div className="flex-1">
          <p className="font-medium text-sm">{item.description}</p>
          <p className="text-xs text-slate-600">
            Part: {item.partNumber || 'N/A'} | Qty: {item.quantity} × AOA{item.unitPrice?.toLocaleString() || '0'}
          </p>
        </div>
        <p className="font-bold text-sm mr-3">AOA{item.total?.toLocaleString() || '0'}</p>
        
        {!isJobReadOnly && (
          <Button 
            size="sm" 
            variant="ghost" 
            onClick={() => removeJobItem(item.id)}
            className="text-red-600 hover:text-red-700"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    ))}
  </div>
) : (
  <p className="text-slate-500 text-sm">No parts added</p>
)}

{!isJobReadOnly && (
  <Button onClick={() => setShowJobPartsPicker(true)} size="sm">
    <Plus className="h-4 w-4 mr-2" />
    Add Parts
  </Button>
)}
```

**4. Hide edit buttons for labour:**

Find labour section and apply same pattern:
```typescript
{/* Find labour list section */}
{jobItems.filter(i => i.isLabor).length > 0 ? (
  <div className="space-y-2">
    {jobItems
      .filter(i => i.isLabor)
      .map(item => (
        <div key={item.id} className="flex justify-between items-center p-2 bg-slate-50 rounded">
          {/* display labour */}
          {!isJobReadOnly && (
            <Button size="sm" variant="ghost" onClick={() => removeJobItem(item.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ))}
  </div>
) : (
  <p className="text-slate-500 text-sm">No labour operations</p>
)}

{!isJobReadOnly && (
  <Button onClick={() => setShowJobLabourPicker(true)} size="sm">
    <Plus className="h-4 w-4 mr-2" />
    Add Labour
  </Button>
)}
```

**5. Hide save button:**

Find the dialog footer/actions and conditionally show save:
```typescript
{/* Dialog footer */}
{!isJobReadOnly && (
  <div className="flex gap-2 justify-end">
    <Button variant="outline" onClick={() => setShowJobDialog(false)}>
      Close
    </Button>
    <Button onClick={saveJob} className="bg-blue-600 hover:bg-blue-700">
      Save Changes
    </Button>
  </div>
)}

{isJobReadOnly && (
  <div className="flex justify-end">
    <Button variant="outline" onClick={() => setShowJobDialog(false)}>
      Close
    </Button>
  </div>
)}
```

---

## Testing Phase 2 Fixes

### Test Bug 2 Fix (Completed jobs appearing):

1. Navigate to VehiclesInService
2. Start a job and move it through stages to "service-completion-review"
3. Click "Approve" in completion review dialog
4. Verify API call to `/api/jobs/[id]/status` succeeds
5. Navigate to CustomerInvoicing → "Ready to Invoice" tab
6. Verify the completed job now appears (it was queried from database)
7. Refresh page → Job still appears (database query, not sample data)

### Test Bug 3 Fix (Read-only mode):

1. Navigate to QuotationsJobs → Jobs tab
2. Click on a job with status "completed"
3. Verify:
   - "Read-Only" badge appears
   - Yellow warning banner explains job is completed
   - No "Add Parts", "Add Labour", "Save Changes" buttons
   - Parts and labour items display in read-only format
4. Close dialog
5. Open another job with status "pending"
6. Verify:
   - No "Read-Only" badge
   - Edit buttons are visible
   - Can add/remove parts and labour
   - Save button is visible

---

## Files to Create/Modify

**New:**
- `src/app/api/jobs/[id]/status/route.ts` (40 lines)

**Modified:**
- `src/components/VehiclesInService.tsx` (update handleCompletionReviewApprove, ~30 lines changed)
- `src/components/QuotationsJobs.tsx` (update job dialog, ~50 lines changed)

**Total**: 120 lines new code, straightforward implementation

---

## Success Criteria

✅ Completed jobs persist to database  
✅ Completed jobs appear in "Ready to Invoice" queue after completion  
✅ Completed job cards open in read-only mode with clear indicator  
✅ Edit/Add/Delete buttons hidden on completed jobs  
✅ Users understand they cannot modify completed jobs  
✅ Page refresh shows completed jobs are still in queue  

---

## Blocking Issues

None. This phase is independent of Phase 3 and 4.
