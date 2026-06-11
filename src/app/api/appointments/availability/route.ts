import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * GET /api/appointments/availability
 * Returns available time slots for a given date and duration
 *
 * Query params:
 * - date: YYYY-MM-DD format
 * - duration: minutes (default 60)
 *
 * Returns: { slots: [{ time, available, technicianCount, technicians }] }
 */
export async function GET(request: NextRequest) {
  const prisma = createPrisma();

  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get('date');
    const durationStr = searchParams.get('duration') || '60';

    if (!dateStr) {
      return NextResponse.json(
        { error: 'date parameter is required' },
        { status: 400 }
      );
    }

    const duration = parseInt(durationStr, 10);
    if (isNaN(duration) || duration <= 0) {
      return NextResponse.json(
        { error: 'duration must be a positive number' },
        { status: 400 }
      );
    }

    // Parse date (YYYY-MM-DD format)
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!year || !month || !day) {
      return NextResponse.json(
        { error: 'Invalid date format. Use YYYY-MM-DD' },
        { status: 400 }
      );
    }

    const targetDate = new Date(year, month - 1, day);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    // Get all active technicians
    const technicians = await prisma.user.findMany({
      where: {
        role: 'TECHNICIAN',
        isActive: true,
      },
      select: { id: true, name: true, employeeNumber: true },
    });

    // Get all appointments on this date
    const appointmentsOnDate = await prisma.appointment.findMany({
      where: {
        date: {
          gte: targetDate,
          lt: nextDay,
        },
      },
      select: {
        time: true,
        duration: true,
        assignedTechnicianId: true,
        bayNumber: true,
      },
    });

    // Generate time slots (08:00 - 17:00, in 30-min intervals)
    const slots: any[] = [];
    for (let hour = 8; hour < 17; hour++) {
      for (let min = 0; min < 60; min += 30) {
        const slotTime = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        const slotStartMin = hour * 60 + min;
        const slotEndMin = slotStartMin + duration;

        // Find technicians available during this slot
        const availableTechs = technicians.filter((tech: any) => {
          // Check if this technician has any overlapping appointments
          const hasConflict = appointmentsOnDate.some((apt: any) => {
            if (apt.assignedTechnicianId !== tech.id) return false;

            const aptStartMin = parseInt(apt.time.split(':')[0]) * 60 + parseInt(apt.time.split(':')[1]);
            const aptEndMin = aptStartMin + apt.duration;

            // Check for overlap: slot starts before apt ends AND slot ends after apt starts
            return slotStartMin < aptEndMin && slotEndMin > aptStartMin;
          });

          return !hasConflict;
        });

        // Check if any bay is available
        const baysOccupied = appointmentsOnDate
          .filter((apt: any) => {
            const aptStartMin = parseInt(apt.time.split(':')[0]) * 60 + parseInt(apt.time.split(':')[1]);
            const aptEndMin = aptStartMin + apt.duration;
            return slotStartMin < aptEndMin && slotEndMin > aptStartMin && apt.bayNumber;
          })
          .map((apt: any) => apt.bayNumber);

        const baysAvailable = [1, 2, 3].filter((bay: number) => !baysOccupied.includes(bay));

        slots.push({
          time: slotTime,
          available: availableTechs.length > 0 && baysAvailable.length > 0,
          technicianCount: availableTechs.length,
          technicians: availableTechs,
          availableBays: baysAvailable,
        });
      }
    }

    await prisma.$disconnect();
    return NextResponse.json({ slots });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Availability check error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
