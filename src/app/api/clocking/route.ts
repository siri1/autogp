import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get('jobId');

  if (!process.env.DATABASE_URL) {
    return NextResponse.json([]);
  }

  try {
    const prisma = createPrisma();
    const clockEntries = await prisma.clockEntry.findMany({
      where: jobId ? { jobId: parseInt(jobId) } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    await prisma.$disconnect();
    return NextResponse.json(clockEntries);
  } catch (e) {
    console.error('Clock entries fetch error:', e);
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  const body = await req.json();

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const prisma = createPrisma();

    // Create clock entry
    const clockEntry = await prisma.clockEntry.create({
      data: {
        jobId: body.jobId,
        jobNumber: body.jobNumber,
        technicianId: body.technicianId || 0,
        technicianName: body.technicianName || 'Unknown',
        vehiclePlate: body.vehiclePlate,
        clockInTime: new Date(body.clockInTime),
        clockOutTime: body.clockOutTime ? new Date(body.clockOutTime) : null,
        totalMinutes: body.totalMinutes,
        status: body.status || 'clocked-in',
        frtHours: body.frtHours || 0,
        actualHours: body.actualHours,
        overageHours: body.overageHours,
        activities: body.activities || [],
        notes: body.notes,
      },
    });

    // Create time activities if provided
    if (body.activities && Array.isArray(body.activities)) {
      for (const activity of body.activities) {
        await prisma.timeActivity.create({
          data: {
            clockEntryId: clockEntry.id,
            activityType: activity.activityType || 'labour',
            description: activity.description,
            startTime: new Date(activity.startTime),
            endTime: activity.endTime ? new Date(activity.endTime) : null,
            durationMinutes: activity.durationMinutes,
          },
        });
      }
    }

    // Create time charges (3-tier billing)
    // TIER 2: Labour (FRT) - fixed rate per job
    if (body.frtHours && body.frtHours > 0) {
      await prisma.timeCharge.create({
        data: {
          jobId: body.jobId,
          clockEntryId: clockEntry.id,
          chargeType: 'frt-labour',
          hours: body.frtHours,
          rate: 375,
          totalAmount: body.frtHours * 375,
          description: `Maintenance labour (FRT: ${body.frtHours.toFixed(1)}h)`,
        },
      });
    }

    // TIER 3: Extra hours - only if actual > FRT
    if (body.overageHours && body.overageHours > 0) {
      await prisma.timeCharge.create({
        data: {
          jobId: body.jobId,
          clockEntryId: clockEntry.id,
          chargeType: 'extra-hours',
          hours: body.overageHours,
          rate: 50,
          totalAmount: body.overageHours * 50,
          description: `Extra hours (${body.overageHours.toFixed(2)}h @ $50/h)`,
        },
      });
    }

    await prisma.$disconnect();
    return NextResponse.json({
      ok: true,
      clockEntry,
      message: `Clocking saved: ${body.actualHours?.toFixed(2) || body.totalMinutes / 60} hours worked`,
    });
  } catch (e) {
    console.error('Clock entry create error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
