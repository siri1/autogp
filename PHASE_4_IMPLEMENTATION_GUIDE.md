# Phase 4: Replace Hardcoded Users with API — Step-by-Step Guide

## The Pattern (Applied to All 15+ Components)

### Example: ClockingSystem.tsx

#### BEFORE (Current - Hardcoded)
```typescript
// ❌ HARDCODED - Static array
const TECHNICIANS: Technician[] = [
  { id: 1, name: 'Mike Rodriguez',  role: 'Senior Technician' },
  { id: 2, name: 'Sarah Chen',      role: 'Senior Technician' },
  { id: 3, name: 'David Thompson',  role: 'Technician' },
  // ... 8 more ...
];

export default function ClockingSystem({...}: ClockingSystemProps) {
  const { t } = useLanguage();
  // Uses TECHNICIANS directly in dropdowns
  return (
    <select>
      {TECHNICIANS.map(tech => (
        <option key={tech.id}>{tech.name}</option>
      ))}
    </select>
  );
}
```

#### AFTER (Updated - API-Driven)
```typescript
import { useTechnicians } from '@/hooks/useUsers'; // ← NEW IMPORT

// ❌ REMOVE THIS:
// const TECHNICIANS: Technician[] = [...]

export default function ClockingSystem({...}: ClockingSystemProps) {
  const { t } = useLanguage();
  
  // ✅ ADD THIS:
  const { technicians, loading } = useTechnicians();
  
  return (
    <select disabled={loading}>
      {loading && <option>Loading technicians...</option>}
      {!loading && technicians.length === 0 && (
        <option>No technicians available</option>
      )}
      {technicians.map(tech => (
        <option key={tech.id} value={tech.id}>
          {tech.name}
        </option>
      ))}
    </select>
  );
}
```

---

## Files to Update (Priority Order)

### TIER 1 (Core Components — Do First)
1. **src/components/ClockingSystem.tsx**
   - Line 42-51: Remove `TECHNICIANS` array
   - Line 132: Add `useTechnicians()` hook
   - Search for `TECHNICIANS.map` and update

2. **src/components/WalkAroundInspection.tsx**
   - Line 38-51: Remove `SAMPLE_TECHNICIANS` and `SAMPLE_SERVICE_ADVISORS`
   - Add `useTechnicians()` and `useServiceAdvisors()` hooks
   - Update technician/advisor dropdown rendering

3. **src/components/AppointmentBooking.tsx**
   - Remove hardcoded sample technicians
   - Add hooks
   - Update technician assignment in appointment form

### TIER 2 (Secondary Components)
4. **src/components/VehiclesInService.tsx**
5. **src/components/QuotationsJobs.tsx**
6. **src/components/TechnicianWorkspace.tsx**
7. **src/components/JobCardPreviewModal.tsx**

### TIER 3 (Remaining Components)
8-15. Other components with `Technician` references:
- ServiceCompletionReview.tsx
- WorkshopKPIs.tsx
- ReportingModule.tsx
- GarageManagement.tsx
- FleetManagement.tsx
- etc.

---

## Complete Implementation Checklist

### For EACH Component:

#### Step 1: Add Hook Import
```typescript
import { useTechnicians, useServiceAdvisors } from '@/hooks/useUsers';
```

#### Step 2: Remove Hardcoded Array
```typescript
// ❌ DELETE:
const SAMPLE_TECHNICIANS = [...]
const SAMPLE_SERVICE_ADVISORS = [...]
```

#### Step 3: Add Hook Calls in Component
```typescript
export default function ComponentName() {
  const { technicians, loading: techLoading } = useTechnicians();
  const { advisors, loading: advLoading } = useServiceAdvisors();
  
  // Use technicians and advisors in dropdowns
}
```

#### Step 4: Update Dropdown/Select Rendering
**BEFORE**:
```typescript
<select>
  {SAMPLE_TECHNICIANS.map(t => (
    <option key={t.id}>{t.name}</option>
  ))}
</select>
```

**AFTER**:
```typescript
<select disabled={techLoading}>
  {techLoading && <option>Loading technicians...</option>}
  {!techLoading && technicians.length === 0 && (
    <option>No technicians available</option>
  )}
  {technicians.map(t => (
    <option key={t.id} value={t.id}>
      {t.name}
    </option>
  ))}
</select>
```

#### Step 5: Test
- Open component in browser
- Verify dropdown populates with API data
- Check loading state works
- Verify selection/assignment works
- Check console for errors

---

## API Endpoints Already Created

### GET /api/users/technicians
**Response**:
```json
[
  { "id": 1, "name": "Mike Rodriguez", "employeeNumber": "TECH-001" },
  { "id": 2, "name": "Sarah Chen", "employeeNumber": "TECH-002" },
  ...
]
```

### GET /api/users/advisors
**Response**:
```json
[
  { "id": 1, "name": "Carlos Ferreira", "employeeNumber": "ADV-001" },
  { "id": 2, "name": "Maria Costa", "employeeNumber": "ADV-002" },
  ...
]
```

### GET /api/users (all users, with optional filtering)
**Query Params**:
- `role=TECHNICIAN` — Get only technicians
- `role=SERVICE_ADVISOR` — Get only advisors
- `isActive=true` — Get only active users
- `isActive=false` — Get only inactive users

---

## Implementation Speed Tips

### Bulk Search & Replace
```bash
# Find all components using hardcoded technicians
grep -r "SAMPLE_TECHNICIANS\|const TECHNICIANS" src/components

# Output shows all files to update
```

### Template Copy-Paste
For each component, use this as a template:

```typescript
"use client";
import { useTechnicians, useServiceAdvisors } from '@/hooks/useUsers';

export default function MyComponent() {
  // Your existing imports...
  const { technicians, loading: techLoading } = useTechnicians();
  const { advisors, loading: advisorLoading } = useServiceAdvisors();
  
  // Replace existing hardcoded arrays in JSX
  return (
    <>
      {/* Technician dropdown */}
      <select disabled={techLoading}>
        {techLoading ? (
          <option>Loading...</option>
        ) : (
          technicians.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))
        )}
      </select>
      
      {/* Service Advisor dropdown */}
      <select disabled={advisorLoading}>
        {advisorLoading ? (
          <option>Loading...</option>
        ) : (
          advisors.map(a => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))
        )}
      </select>
    </>
  );
}
```

---

## Fallback Strategy

If API endpoint fails, the hooks automatically fall back to demo data:

```typescript
// src/hooks/useUsers.ts (lines ~15-23)
if (!process.env.NEXT_PUBLIC_DATABASE_URL) {
  // Demo mode: return hardcoded sample data
  setTechnicians([
    { id: 1, name: 'Mike Rodriguez' },
    // ...
  ]);
  return;
}
```

This means:
- ✅ App works even without database
- ✅ Component renders with sample data if API fails
- ✅ No loading indefinitely or showing blank dropdowns

---

## Success Criteria for Phase 4

Component update is **COMPLETE** when:
- [ ] Hook imported (`import { useTechnicians... }`)
- [ ] Hardcoded array removed
- [ ] Hook called in component
- [ ] Dropdown uses `technicians`/`advisors` from hook
- [ ] Loading state handled
- [ ] No console errors
- [ ] Dropdown populates with API data (or demo data)
- [ ] Selection/value binding works

---

## Quick Summary

**What's happening**:
- Users are now in the database (User model)
- API endpoints fetch them by role
- Hooks provide easy access to UI components
- Components replace hardcoded arrays with hook data

**Why it matters**:
- ✅ Single source of truth (database)
- ✅ Easy to add/remove/modify users without code changes
- ✅ Flexible role-based filtering
- ✅ Scales to thousands of users

**Time estimate**:
- ClockingSystem: ~5-10 min
- WalkAroundInspection: ~10-15 min
- AppointmentBooking: ~10-15 min
- Each remaining component: ~3-5 min
- **Total Tier 1-3: ~2-3 hours**

---

## Next Phase (Phase 5)

Once all components updated with API-sourced users, move to Appointments module:
- Schema enhancements (ServiceType enum, AppointmentStatus)
- API endpoints for availability slots
- Calendar UI
- Appointment forms
- Job card auto-creation on status change
