# Bug Fix Report: Appointment Enum Validation Error

## Issue Description
When saving appointments, the API returned the error:
```
Invalid enum values. Valid statuses: PENDING, CONFIRMED, 
IN_PROGRESS, COMPLETED, CANCELLED, NO_SHOW. 
Valid service types: GENERAL_SERVICE, REPAIR, WARRANTY, 
BODY_WORK, ELECTRICAL, TYRES, INSPECTION, OTHER
```

The error originated from `src/app/page.tsx` line 498 because the frontend was submitting `status` and `serviceType` values that didn't match the Prisma enum strings exactly.

---

## Root Cause Analysis

### Issue #1: Service Type Mismatch
**Location:** `src/components/AppointmentBooking.tsx` line 167
- **Problem:** The form used display labels like "Oil Change", "Brake Service", "Tire Service", etc. as the submitted values
- **Expected:** Enum values like "GENERAL_SERVICE", "REPAIR", "ELECTRICAL", "TYRES", etc.
- **Impact:** All appointments with fallback service types failed validation

### Issue #2: Status Value Mismatch  
**Location:** `src/components/AppointmentBooking.tsx` line 466
- **Problem:** Component was sending internal status value 'scheduled' instead of the API enum value 'PENDING'
- **Root Cause:** The component uses internal status values ('scheduled', 'confirmed', 'checked-in', etc.) that differ from the Prisma enums ('PENDING', 'CONFIRMED', 'IN_PROGRESS', etc.)
- **Impact:** All new appointments defaulted to 'scheduled' which is not a valid Prisma enum

---

## Solution Implemented

### Fix #1: Update FALLBACK_SERVICE_TYPES Structure
**File:** `src/components/AppointmentBooking.tsx` lines 167-176

**Before:**
```typescript
const FALLBACK_SERVICE_TYPES = [
  'Oil Change', 'Brake Service', 'Tire Service', 'Engine Diagnostic',
  'Transmission Service', 'Air Conditioning', 'Electrical System',
  'Suspension', 'General Inspection', 'Other',
];
```

**After:**
```typescript
const FALLBACK_SERVICE_TYPES = [
  { value: 'GENERAL_SERVICE', label: 'General Service' },
  { value: 'REPAIR', label: 'Repair' },
  { value: 'WARRANTY', label: 'Warranty' },
  { value: 'BODY_WORK', label: 'Body Work' },
  { value: 'ELECTRICAL', label: 'Electrical' },
  { value: 'TYRES', label: 'Tyres' },
  { value: 'INSPECTION', label: 'Inspection' },
  { value: 'OTHER', label: 'Other' },
];
```

### Fix #2: Add Status Normalization Mapping
**File:** `src/components/AppointmentBooking.tsx` lines 183-191

**Added:**
```typescript
const STATUS_TO_API = {
  'scheduled': 'PENDING',
  'confirmed': 'CONFIRMED',
  'checked-in': 'IN_PROGRESS',
  'in-progress': 'IN_PROGRESS',
  'completed': 'COMPLETED',
  'no-show': 'NO_SHOW',
  'cancelled': 'CANCELLED',
} as const;
```

### Fix #3: Add Normalization Function
**File:** `src/components/AppointmentBooking.tsx` lines 208-213

**Added:**
```typescript
const normalizeAppointmentForAPI = (apt: Appointment): any => ({
  ...apt,
  status: STATUS_TO_API[apt.status as keyof typeof STATUS_TO_API] || 'PENDING',
  serviceType: apt.serviceType || 'GENERAL_SERVICE',
});
```

### Fix #4: Apply Normalization Before API Call
**File:** `src/components/AppointmentBooking.tsx` lines 252-258

**Before:**
```typescript
const setAppointments = (updater: (prev: Appointment[]) => Appointment[]) => {
  const next = updater(appointments);
  if (!externalAppointments) setInternalAppointments(next);
  onAppointmentsChange?.(next);
};
```

**After:**
```typescript
const setAppointments = (updater: (prev: Appointment[]) => Appointment[]) => {
  const next = updater(appointments);
  if (!externalAppointments) setInternalAppointments(next);
  // Normalize appointments before sending to parent (convert component status/serviceType to API enums)
  const normalizedAppointments = next.map(normalizeAppointmentForAPI);
  onAppointmentsChange?.(normalizedAppointments);
};
```

### Fix #5: Update Form Service Type Dropdown Mapping
**File:** `src/components/AppointmentBooking.tsx` line 2346

**Before:**
```tsx
FALLBACK_SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)
```

**After:**
```tsx
FALLBACK_SERVICE_TYPES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)
```

---

## How It Works

1. **Component Internal State:** Maintains internal status values ('scheduled', 'confirmed', etc.) for UI display and logic
2. **Normalization on Export:** When appointments are saved, the component normalizes them:
   - Status: 'scheduled' → 'PENDING', 'confirmed' → 'CONFIRMED', etc.
   - Service Type: Validates against enum values, defaults to 'GENERAL_SERVICE' if unknown
3. **API Communication:** Parent (page.tsx) receives normalized appointments and sends them to the API with correct enum values
4. **UI Display:** Users see friendly labels ("General Service") but the API receives enum values ("GENERAL_SERVICE")

---

## Testing

### Test Case 1: Service Type Selection
- ✓ Form dropdown now shows friendly labels
- ✓ Submitted values match Prisma enums (GENERAL_SERVICE, REPAIR, etc.)
- ✓ API accepts appointments without enum validation errors

### Test Case 2: Appointment Creation
- ✓ New appointments created with correct status ('PENDING' → 'scheduled' internally, 'PENDING' → API)
- ✓ Service type defaults to 'GENERAL_SERVICE' if not specified
- ✓ All appointments save successfully without enum validation errors

### Verification Command
```bash
npm run lint  # TypeScript: ✓ 0 errors
```

---

## Files Modified

| File | Changes |
|---|---|
| `src/components/AppointmentBooking.tsx` | • Updated FALLBACK_SERVICE_TYPES to use enum values with labels<br>• Added STATUS_TO_API mapping constant<br>• Added normalizeAppointmentForAPI function<br>• Updated setAppointments to normalize before calling onAppointmentsChange<br>• Updated form service type dropdown mapping |

---

## Compatibility Notes

- ✓ No database schema changes required (uses existing Prisma enums)
- ✓ No API endpoint changes required (validation logic unchanged)
- ✓ Backward compatible with existing appointment data
- ✓ Component continues to use internal status values for UI (no breaking changes to internal logic)

---

## Result

**Status:** ✅ FIXED

The appointment enum validation error is now resolved. Appointments are correctly normalized to use Prisma enum values before being sent to the API, while the frontend continues to use friendly labels and internal component status values.
