'use server';

import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';
import {
  validateMechanic,
  validateJobForClocking,
  validateVehicle,
  validateMechanicNotClockedIn,
  validateMechanicClockedIn,
  type ClockingValidationError
} from './validation';

/**
 * Clock in: Mechanic starts working on a job
 *
 * Guard: Mechanic can have only 1 open entry at a time (enforced at DB level)
 * Guard: Job must be in ORDEM_SERVICO status
 */
export async function clockIn(
  mechanicId: number,
  jobId: number,
  vehicleId: number,
  notes?: string
): Promise<{ success: boolean; clockEntryId?: number; error?: ClockingValidationError | string }> {
  const prisma = createPrisma();

  try {
    // Validate all preconditions
    const mechanicError = await validateMechanic(mechanicId);
    if (mechanicError) {
      return { success: false, error: mechanicError };
    }

    const jobError = await validateJobForClocking(jobId);
    if (jobError) {
      return { success: false, error: jobError };
    }

    const vehicleError = await validateVehicle(vehicleId);
    if (vehicleError) {
      return { success: false, error: vehicleError };
    }

    const alreadyClockedInError = await validateMechanicNotClockedIn(mechanicId);
    if (alreadyClockedInError) {
      return { success: false, error: alreadyClockedInError };
    }

    // Create clocking entry
    const clockEntry = await prisma.clockEntry.create({
      data: {
        jobId,
        mechanicId,
        vehicleId,
        clockInTime: new Date(),
        status: 'OPEN',
        notes: notes || null
      }
    });

    await prisma.$disconnect();

    revalidatePath('/clocking');
    revalidatePath('/workshop-board');

    return {
      success: true,
      clockEntryId: clockEntry.id
    };
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    return { success: false, error: `Failed to clock in: ${errorMsg}` };
  }
}

/**
 * Clock out: Mechanic finishes working on a job
 *
 * Computes totalMinutes and closes the entry
 */
export async function clockOut(
  mechanicId: number,
  notes?: string
): Promise<{ success: boolean; clockEntryId?: number; totalMinutes?: number; error?: ClockingValidationError | string }> {
  const prisma = createPrisma();

  try {
    // Validate mechanic is clocked in
    const clockInCheck = await validateMechanicClockedIn(mechanicId);
    if ('code' in clockInCheck) {
      return { success: false, error: clockInCheck };
    }

    const { openEntry } = clockInCheck;
    const now = new Date();
    const totalMinutes = Math.floor((now.getTime() - openEntry.clockInTime.getTime()) / 60000);

    // Update entry: close it and compute duration
    const updatedEntry = await prisma.clockEntry.update({
      where: { id: openEntry.id },
      data: {
        clockOutTime: now,
        totalMinutes,
        status: 'CLOSED',
        notes: notes ? `${openEntry.notes || ''}\n[Clock-out]: ${notes}` : openEntry.notes
      }
    });

    await prisma.$disconnect();

    revalidatePath('/clocking');
    revalidatePath('/workshop-board');

    return {
      success: true,
      clockEntryId: updatedEntry.id,
      totalMinutes
    };
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    return { success: false, error: `Failed to clock out: ${errorMsg}` };
  }
}

/**
 * Auto-close clocking entries when job is completed
 *
 * Triggered when Appointment.status → TRABALHO_CONCLUIDO
 * Closes all OPEN entries for that job with a system note
 */
export async function autoCloseClockingEntries(
  jobId: number
): Promise<{ success: boolean; closedCount?: number; error?: string }> {
  const prisma = createPrisma();

  try {
    const now = new Date();

    // Find all OPEN entries for this job
    const openEntries = await prisma.clockEntry.findMany({
      where: {
        jobId,
        status: 'OPEN'
      },
      select: { id: true, clockInTime: true }
    });

    if (openEntries.length === 0) {
      await prisma.$disconnect();
      return { success: true, closedCount: 0 };
    }

    // Close all entries atomically
    const closedEntries = await prisma.$transaction(
      openEntries.map((entry) => {
        const totalMinutes = Math.floor((now.getTime() - entry.clockInTime.getTime()) / 60000);
        return prisma.clockEntry.update({
          where: { id: entry.id },
          data: {
            clockOutTime: now,
            totalMinutes,
            status: 'CLOSED',
            notes: '[System auto-close] Job completed (TRABALHO_CONCLUIDO)'
          }
        });
      })
    );

    await prisma.$disconnect();

    revalidatePath('/clocking');
    revalidatePath('/workshop-board');

    return {
      success: true,
      closedCount: closedEntries.length
    };
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    return { success: false, error: `Failed to auto-close entries: ${errorMsg}` };
  }
}
