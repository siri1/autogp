import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

interface MechanicBoardCard {
  mechanicId: number;
  name: string;
  photoUrl: string | null;
  employeeNumber: string | null;
  status: 'WORKING' | 'IDLE';
  // If WORKING
  jobNumber?: string;
  vehiclePlate?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  elapsedSeconds?: number;
  // If IDLE
  idleSeconds?: number;
  lastClockOutTime?: string;
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json([]);
  }

  try {
    const prisma = createPrisma();
    const now = new Date();

    // Get all active technicians with mechanic profiles
    const mechanics = await prisma.user.findMany({
      where: {
        role: 'TECHNICIAN',
        isActive: true
      },
      include: {
        mechanicProfile: true,
        clockingEntries: {
          where: {
            status: 'OPEN'
          },
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
                vehiclePlate: true,
                vehicleMake: true,
                vehicleModel: true
              }
            }
          },
          take: 1,
          orderBy: { clockInTime: 'desc' }
        }
      }
    });

    // Get last clock-out time for each mechanic (for idle time calculation)
    const lastClockOuts = await prisma.clockEntry.groupBy({
      by: ['mechanicId'],
      _max: { clockOutTime: true },
      where: {
        status: 'CLOSED'
      }
    });

    const clockOutMap = new Map(
      lastClockOuts.map((entry) => [entry.mechanicId, entry._max.clockOutTime])
    );

    // Build board cards
    const boardCards: MechanicBoardCard[] = mechanics.map((mechanic) => {
      const openEntry = mechanic.clockingEntries[0];

      if (openEntry) {
        // Mechanic is working
        const elapsedSeconds = Math.floor((now.getTime() - openEntry.clockInTime.getTime()) / 1000);
        return {
          mechanicId: mechanic.id,
          name: mechanic.name,
          photoUrl: mechanic.mechanicProfile?.photoUrl || null,
          employeeNumber: mechanic.employeeNumber,
          status: 'WORKING',
          jobNumber: openEntry.job?.jobNumber,
          vehiclePlate: openEntry.job?.vehiclePlate,
          vehicleMake: openEntry.job?.vehicleMake,
          vehicleModel: openEntry.job?.vehicleModel,
          elapsedSeconds
        };
      } else {
        // Mechanic is idle
        const lastClockOut = clockOutMap.get(mechanic.id);
        const idleSeconds = lastClockOut
          ? Math.floor((now.getTime() - lastClockOut.getTime()) / 1000)
          : undefined;

        return {
          mechanicId: mechanic.id,
          name: mechanic.name,
          photoUrl: mechanic.mechanicProfile?.photoUrl || null,
          employeeNumber: mechanic.employeeNumber,
          status: 'IDLE',
          idleSeconds,
          lastClockOutTime: lastClockOut?.toISOString() || undefined
        };
      }
    });

    await prisma.$disconnect();

    // Return with summary counters
    const working = boardCards.filter((m) => m.status === 'WORKING').length;
    const idle = boardCards.filter((m) => m.status === 'IDLE').length;

    return NextResponse.json({
      mechanics: boardCards,
      summary: {
        totalMechanics: boardCards.length,
        working,
        idle,
        timestamp: now.toISOString()
      }
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Board data error:', errorMsg);
    return NextResponse.json(
      { error: errorMsg },
      { status: 500 }
    );
  }
}
