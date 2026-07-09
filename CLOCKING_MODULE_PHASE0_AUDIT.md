# AutoGP Clocking Module — Phase 0 Audit Report

**Date**: 2026-07-09  
**Task**: Mechanic Clocking Module (Módulo de Ponto de Mecânicos)  
**Scope**: Read-only schema audit and migration planning

---

## Executive Summary

The AutoGP schema **already has foundational clocking tables** (`ClockEntry`, `TimeActivity`, `TimeCharge`). However, they lack proper foreign-key relationships and constraints required for production use. The audit identifies a clear migration path: **enhance existing models** rather than build from scratch.

**Migration complexity**: LOW-MEDIUM  
**Risk level**: LOW (additive changes, no breaking migrations)  
**Go/No-go**: ✅ **READY TO PROCEED WITH PHASE 1**

---

## Part 1: Current Schema State

### Existing Clocking Tables

#### ClockEntry (Lines 516–533)
```
- jobId: Int (denormalized; no FK)
- jobNumber: String (denormalized)
- technicianId: Int (no FK to User)
- technicianName: String (denormalized)
- vehiclePlate: String (denormalized; no FK to Vehicle)
- clockInTime: DateTime
- clockOutTime: DateTime? (nullable for open entries)
- totalMinutes: Int?
- status: String (free text, not enum)
- notes: String?
- frtHours, actualHours, overageHours: Float (labour metrics)
- activities: Json (related TimeActivity objects)
```

**Status**: ⚠️ Functional but lacks referential integrity

#### TimeActivity (Lines 535–549)
```
- clockEntryId: Int (no FK)
- activityType: String (free text)
- description, startTime, endTime, durationMinutes
- partId, partName, quantity, costPerUnit, totalCost
```

**Status**: ✅ Useful for detailed tracking; FK will be added

#### TimeCharge (Lines 551–561)
```
- jobId: Int (no FK)
- clockEntryId: Int? (no FK)
- chargeType, hours, rate, totalAmount, description
```

**Status**: ⚠️ Bridge table; FKs needed

### Candidate Models for Extension

#### User (Lines 52–68)
```
- name, email, password, role (enum: TECHNICIAN, etc.)
- employeeNumber (unique)
- avatar (String) ← Good for mechanic photos
- phone, isActive
```

**Status**: ✅ Can serve as mechanic base  
**Gap**: No specialisation field, no photo URL validation

#### Job (Lines 224–260)
```
- jobNumber (unique)
- cardStatus (JobCardStatus enum)
- assignedTechnicianId, assignedTechnicianName
- vehiclePlate (String, not FK)
```

**Status**: ✅ Service order model exists  
**Gap**: vehiclePlate should be FK to Vehicle; cardStatus enum doesn't align with Appointment.status enum

#### Vehicle (Lines 392–410)
```
- plate (unique)
- make, model, year, vin, color, engineType
- No relationships from other tables
```

**Status**: ✅ Vehicle data complete  
**Gap**: ClockEntry.vehiclePlate should FK here

#### Appointment (Lines 88–164)
```
- status enum (AppointmentStatus): MARCACAO, RECEPCAO_CONFIRMADA, ORCAMENTACAO, ...
  - **ORDEM_SERVICO** ← Vehicle in-service, ready for clocking
  - TRABALHO_CONCLUIDO ← Work finished; trigger auto-close of open clock entries
  - CANCELADO ← Appointment cancelled; cascade close clock entries
```

**Status**: ✅ Workflow states exist  
**Note**: Job.cardStatus and Appointment.status enums are **separate** (not aligned). Need to clarify which is authoritative for "in-service" state.

---

## Part 2: Data Model Gaps & Migration Plan

### Gap 1: ClockEntry Lacks Foreign Key Relationships

**Current state**:
```prisma
model ClockEntry {
  jobId: Int                 // String reference only
  jobNumber: String          // Denormalized
  technicianId: Int          // String reference only
  technicianName: String     // Denormalized
  vehiclePlate: String       // String reference only (no FK)
}
```

**Required change**:
```prisma
model ClockEntry {
  // ... existing fields ...
  
  // Add FKs
  jobId: Int
  job: Job @relation(fields: [jobId], references: [id])
  
  mechanicId: Int            // Rename from technicianId for clarity
  mechanic: User @relation(fields: [mechanicId], references: [id], name: "MechanicClocking")
  
  vehicleId: Int             // NEW: link to vehicle
  vehicle: Vehicle @relation(fields: [vehicleId], references: [id])
  
  // Remove denormalized fields or keep for query performance
  jobNumber: String?         // Denormalized; can be removed
  technicianName: String?    // Denormalized; can be removed
  vehiclePlate: String?      // Denormalized; can be removed
  
  // Add constraints
  status: ClockingStatus @default(OPEN)  // Enum: OPEN | CLOSED
}

enum ClockingStatus {
  OPEN
  CLOSED
}
```

### Gap 2: No Unique Constraint on Open Clocking Entries

**Required**:
```prisma
model ClockEntry {
  // ... fields ...
  
  @@unique([mechanicId], where: { status: OPEN })  // DB constraint: max 1 open per mechanic
}
```

### Gap 3: TimeActivity & TimeCharge Missing FKs

**Required changes**:
```prisma
model TimeActivity {
  id: Int
  clockEntryId: Int
  clockEntry: ClockEntry @relation(fields: [clockEntryId], references: [id], onDelete: Cascade)
  // ... other fields ...
}

model TimeCharge {
  id: Int
  jobId: Int
  job: Job @relation(fields: [jobId], references: [id], onDelete: Cascade)
  clockEntryId: Int?
  clockEntry: ClockEntry? @relation(fields: [clockEntryId], references: [id], onDelete: SetNull)
  // ... other fields ...
}
```

### Gap 4: No Mechanic Specialisation

**Optional enhancement**:
```prisma
enum MechanicSpecialisation {
  GENERAL
  ELECTRICAL
  ENGINE
  BODYWORK
  TRANSMISSION
  SUSPENSION
  BRAKES
  DIAGNOSTICS
}

// Extend User or create Mechanic pivot
model MechanicProfile {
  id: Int @id @default(autoincrement())
  userId: Int @unique
  user: User @relation(fields: [userId], references: [id])
  specialisations: MechanicSpecialisation[] @default([])
  photoUrl: String?         // URL to mechanic photo
  active: Boolean @default(true)
  createdAt: DateTime @default(now())
  updatedAt: DateTime @updatedAt
}
```

**Alternative**: Add fields directly to User (simpler, but User becomes domain-heavy).

### Gap 5: Job.vehiclePlate Should Be FK

**Current**:
```prisma
model Job {
  vehiclePlate: String      // Denormalized; no FK to Vehicle
}
```

**Should be**:
```prisma
model Job {
  vehicleId: Int?
  vehicle: Vehicle? @relation(fields: [vehicleId], references: [id])
  vehiclePlate: String      // Keep for denormalization/query performance
}
```

### Gap 6: Appointment.status vs Job.cardStatus Alignment

**Issue**: Two parallel status enums exist:
- `Appointment.status` (MARCACAO → ORDEM_SERVICO → FATURADO → PAGO)
- `Job.cardStatus` (CHECKED_IN → IN_PROGRESS → COMPLETED → PAID)

**Question for stakeholder**: Which is authoritative for "vehicle in-service" state?
- If **Appointment.status == ORDEM_SERVICO**, vehicle is clocking-eligible?
- If **Job.cardStatus == IN_PROGRESS**, vehicle is clocking-eligible?

**Recommendation**: Use **Appointment.status == ORDEM_SERVICO** as the gating condition (simpler, aligns with existing workflow).

---

## Part 3: Migration Plan (Phases 1–4)

### Phase 1: Schema & Constraints
1. Add `ClockingStatus` enum (OPEN, CLOSED)
2. Add FKs to ClockEntry: `job`, `mechanic` (renamed from `technicianId`)
3. Add `vehicleId` FK to ClockEntry → Vehicle
4. Add FK to TimeActivity → ClockEntry
5. Add FK to TimeCharge → Job, ClockEntry
6. Add unique constraint: `@@unique([mechanicId], where: { status: "OPEN" })`
7. Add FK to Job → Vehicle (optional, for denormalization cleanup)
8. (Optional) Create `MechanicProfile` model or extend User with photo/specialisation
9. Seed test data: 3–5 mechanics with photos
10. Write migration & test constraints

**Output**: Updated `schema.prisma`, migration file, seed script

### Phase 2: API & Server Actions
1. **Clock-in** endpoint: `POST /api/clocking/clock-in`
   - Input: jobId, vehicleId (from Job), mechanicId (from Auth)
   - Guard: Appointment.status == ORDEM_SERVICO
   - Guard: Mechanic has no open entry
   - Guard (optional): Override flag for supervisor
   - Output: New ClockEntry record
   
2. **Clock-out** endpoint: `POST /api/clocking/clock-out`
   - Input: clockEntryId
   - Logic: Compute totalMinutes, set status = CLOSED
   - Output: Closed ClockEntry
   
3. **Auto-close on job completion** server action
   - Trigger: Job.cardStatus → COMPLETED (or Appointment.status → TRABALHO_CONCLUIDO)
   - Logic: Find all OPEN ClockEntry for job, clock out with notes
   
4. **Board data endpoint**: `GET /api/clocking/board`
   - Return: List of mechanics with current clocking status
   - Fields: mechanic name, photo, current job (if clocked in), elapsed time, idle time
   - Format: JSON suitable for React dashboard
   
5. **Guard validation** (unit-testable):
   - Single open entry per mechanic
   - Job must be in-service
   - Clock-out before clock-in on different job

**Output**: API routes, server actions, validation functions

### Phase 3: UI — Mechanic Board & Clock Controls
1. **Page**: `/app/clocking` (or `/app/workshop-board`)
   - Role: TECHNICIAN, SUPERVISOR, ADMIN (read-only for others)
   - Layout: Grid of mechanic cards
   
2. **Mechanic Card**:
   - Photo (avatar fallback if missing)
   - Name, employee number
   - Status badge (WORKING = green, IDLE = grey)
   - If WORKING: vehicle plate, job number, elapsed timer (live)
   - If IDLE: idle time since last clock-out
   - Action buttons (CLOCK IN / CLOCK OUT) — only visible to own mechanic or supervisor
   
3. **Clock-in/out form** (embedded on Job Card view):
   - One-tap clock in/out
   - Supervisor override checkbox
   - Notes field (optional)
   
4. **Auto-refresh**:
   - Polling (5s interval) or SSE
   - For wall-mounted screen, polling is simpler
   
5. **Filters** (future phase):
   - By workshop/bay
   - By specialisation
   
6. **Summary counters** (top of board):
   - X mechanics working
   - Y mechanics idle
   - Z vehicles in service

**Output**: React components, server data endpoints, styling (Tailwind)

### Phase 4: Reports & Integration
1. **Job card detail**: Show clocking breakdown
   - Mechanic, in, out, duration
   - Actual hours vs estimated (from Job.items)
   - Variance (over/under)
   
2. **Mechanic utilisation report**: Daily/weekly
   - Hours worked per mechanic
   - Utilisation % (worked ÷ available time)
   - API endpoint returning JSON
   
3. **Auto-close integration**:
   - Wire `Job.cardStatus → COMPLETED` trigger
   - Or wire `Appointment.status → TRABALHO_CONCLUIDO` trigger
   - Auto-close all OPEN ClockEntry for that job
   
4. **Export**: CSV/Excel from reports (already have Excel export utilities)

**Output**: Report pages, integration with job completion flow

---

## Part 4: Risk & Dependencies

### Dependencies
- ✅ User model (existing)
- ✅ Job model (existing)
- ✅ Vehicle model (existing)
- ✅ Appointment workflow (existing; Phase 1–2 audit already complete)
- ✅ ClockEntry, TimeActivity tables (existing but need FK updates)

### Data Migration Concerns
- ✅ No breaking changes; adding FKs retroactively with nullable/defaulted columns
- ⚠️ Existing ClockEntry records: technicianId, jobId strings must be backfilled as FKs
  - **Plan**: Create data migration script in Prisma to populate mechanicId from technicianId
  - **Alternative**: Keep denormalized fields, add FKs as optional until backfill completes

### Permission Model
- **Mechanic**: Clock in/out for self only (mechanicId from Auth context)
- **Supervisor/Manager**: Can override, edit, close entries
- **Board viewer**: Read-only display role (no writes)

### UI/UX Considerations
- Live timers on mechanic cards (client-side, sync every 5s)
- Wall-mounted board refresh (5s polling sufficient, or SSE for real-time)
- Fallback avatar if photo missing (use Lucide-react User icon or initials)

---

## Part 5: Schema Changes Summary

### Files to modify:
1. `prisma/schema.prisma`
   - Update ClockEntry model
   - Add ClockingStatus enum
   - Add FKs to TimeActivity, TimeCharge
   - (Optional) Create MechanicProfile model
   
2. `prisma/migrations/` (new migration file)
   - Add FKs, constraints, enums
   - Backfill mechanicId from technicianId
   
3. `prisma/seed.ts` (update)
   - Create test mechanics with photos
   - Seed sample ClockEntry data

### Database constraints to enforce:
- `@@unique([mechanicId], where: { status: "OPEN" })` on ClockEntry
- Foreign keys: ClockEntry → Job, User, Vehicle
- Foreign keys: TimeActivity → ClockEntry
- Foreign keys: TimeCharge → Job, ClockEntry (optional)

---

## Approval Checklist

Before proceeding to **Phase 1**, confirm:

- [ ] Gap 6 decision: Which status enum gates clocking-in? (Recommend: `Appointment.status == ORDEM_SERVICO`)
- [ ] MechanicProfile model: Separate table or extend User? (Recommend: Separate, for clarity)
- [ ] Photo storage: Cloudinary, local `/public/uploads`, or S3? (Recommend: Local for now, configure later)
- [ ] Auto-close trigger: On `Job.cardStatus → COMPLETED` or `Appointment.status → TRABALHO_CONCLUIDO`? (Recommend: Appointment, simpler)

---

## Summary

✅ **Audit complete. Ready to proceed to Phase 1.**

The clocking infrastructure already exists; Phase 1 focuses on:
1. Adding proper foreign-key relationships
2. Adding constraints (single open entry per mechanic)
3. Seeding test data
4. Validating the schema changes with unit tests

No blocking issues identified. **Low risk**, **high value** (enables live mechanic tracking).
