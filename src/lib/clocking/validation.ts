/**
 * Clocking module validation utilities
 * Unit-testable guard functions for clock-in/out operations
 */

import createPrisma from '@/lib/db';

export interface ClockingValidationError {
  code: 'MECHANIC_NOT_FOUND' | 'JOB_NOT_FOUND' | 'INVALID_JOB_STATUS' | 'MECHANIC_ALREADY_CLOCKED_IN' | 'NO_OPEN_ENTRY' | 'VEHICLE_NOT_FOUND';
  message: string;
}

/**
 * Validate mechanic exists and is active
 */
export async function validateMechanic(mechanicId: number): Promise<ClockingValidationError | null> {
  const prisma = createPrisma();
  try {
    const mechanic = await prisma.user.findUnique({
      where: { id: mechanicId },
      select: { id: true, isActive: true, role: true }
    });

    if (!mechanic) {
      await prisma.$disconnect();
      return {
        code: 'MECHANIC_NOT_FOUND',
        message: `Mechanic (userId: ${mechanicId}) not found`
      };
    }

    if (!mechanic.isActive) {
      await prisma.$disconnect();
      return {
        code: 'MECHANIC_NOT_FOUND',
        message: `Mechanic (userId: ${mechanicId}) is not active`
      };
    }

    await prisma.$disconnect();
    return null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Validate job exists and is in clocking-eligible state (ORDEM_SERVICO)
 */
export async function validateJobForClocking(jobId: number): Promise<ClockingValidationError | null> {
  const prisma = createPrisma();
  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true }
    });

    if (!job) {
      await prisma.$disconnect();
      return {
        code: 'JOB_NOT_FOUND',
        message: `Job (jobId: ${jobId}) not found`
      };
    }

    // Verify appointment is in ORDEM_SERVICO status
    const appointment = await prisma.appointment.findUnique({
      where: { jobCardId: jobId },
      select: { id: true, status: true }
    });

    if (!appointment) {
      await prisma.$disconnect();
      return {
        code: 'INVALID_JOB_STATUS',
        message: `No appointment found for job (jobId: ${jobId})`
      };
    }

    if (appointment.status !== 'ORDEM_SERVICO') {
      await prisma.$disconnect();
      return {
        code: 'INVALID_JOB_STATUS',
        message: `Appointment status is ${appointment.status}; must be ORDEM_SERVICO to clock in. Job (jobId: ${jobId})`
      };
    }

    await prisma.$disconnect();
    return null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Validate vehicle exists
 */
export async function validateVehicle(vehicleId: number): Promise<ClockingValidationError | null> {
  const prisma = createPrisma();
  try {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true }
    });

    if (!vehicle) {
      await prisma.$disconnect();
      return {
        code: 'VEHICLE_NOT_FOUND',
        message: `Vehicle (vehicleId: ${vehicleId}) not found`
      };
    }

    await prisma.$disconnect();
    return null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Validate mechanic doesn't have an open clocking entry
 */
export async function validateMechanicNotClockedIn(mechanicId: number): Promise<ClockingValidationError | null> {
  const prisma = createPrisma();
  try {
    const openEntry = await prisma.clockEntry.findFirst({
      where: {
        mechanicId,
        status: 'OPEN'
      },
      select: { id: true, jobId: true }
    });

    if (openEntry) {
      await prisma.$disconnect();
      return {
        code: 'MECHANIC_ALREADY_CLOCKED_IN',
        message: `Mechanic (userId: ${mechanicId}) is already clocked in on job (jobId: ${openEntry.jobId}). Must clock out first.`
      };
    }

    await prisma.$disconnect();
    return null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Validate mechanic has an open clocking entry
 */
export async function validateMechanicClockedIn(mechanicId: number): Promise<{ openEntry: any } | ClockingValidationError> {
  const prisma = createPrisma();
  try {
    const openEntry = await prisma.clockEntry.findFirst({
      where: {
        mechanicId,
        status: 'OPEN'
      },
      select: { id: true, jobId: true, vehicleId: true, clockInTime: true }
    });

    if (!openEntry) {
      await prisma.$disconnect();
      return {
        code: 'NO_OPEN_ENTRY',
        message: `Mechanic (userId: ${mechanicId}) has no open clocking entry. Must clock in first.`
      };
    }

    await prisma.$disconnect();
    return { openEntry };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}
