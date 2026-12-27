import { NextResponse } from 'next/server';
import { SAMPLE_IN_SERVICE } from '@/components/VehiclesInService';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();
    const rows = await prisma.vehicleInService.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(rows);
  } catch (e) {
    console.error('Vehicles in service GET error:', e);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const items = await req.json();

    // Validate is array
    if (!Array.isArray(items)) {
      return NextResponse.json(
        { error: 'Request body must be an array of vehicles' },
        { status: 400 }
      );
    }

    // Validate required fields
    const invalid = items.filter((v: any) => !v.jobNumber || !v.plate || !v.make || !v.model);
    if (invalid.length > 0) {
      return NextResponse.json(
        {
          error: `${invalid.length} vehicles missing required fields: jobNumber, plate, make, model`,
          invalidCount: invalid.length
        },
        { status: 400 }
      );
    }

    const prisma = createPrisma();

    // Check for active jobs with same plate, for newly arriving vehicles only
    for (const vis of items) {
      if (await prisma.vehicleInService.findFirst({ where: { jobNumber: vis.jobNumber } })) continue;
      const activeJob = await prisma.job.findFirst({
        where: {
          vehiclePlate: { equals: vis.plate, mode: 'insensitive' },
          cardStatus: { notIn: ['INVOICED', 'PAID'] },
          NOT: { jobNumber: vis.jobNumber } // allow update of own record
        },
        select: {
          jobNumber: true,
          cardStatus: true
        }
      });

      if (activeJob) {
        await prisma.$disconnect();
        return NextResponse.json(
          {
            error: `Plate ${vis.plate} already has active job ${activeJob.jobNumber} (${activeJob.cardStatus})`
          },
          { status: 409 }
        );
      }
    }

    // Upsert instead of delete-all - preserve existing records
    let created = 0, updated = 0;

    for (const item of items) {
      const vis = pick(item, [
        'jobNumber', 'plate', 'make', 'model', 'year', 'ownerName', 'ownerPhone', 'technicianName', 'bayNumber',
        'serviceType', 'stage', 'entryDate', 'entryTime', 'estimatedCompletion', 'notes', 'pendingJobItems',
        'bookedDate', 'appointmentId', 'inspectionId',
      ] as const);
      const existing = await prisma.vehicleInService.findFirst({
        where: { jobNumber: vis.jobNumber }
      });

      if (existing) {
        await prisma.vehicleInService.update({
          where: { id: existing.id },
          data: vis
        });
        updated++;
      } else {
        await prisma.vehicleInService.create({ data: vis });
        created++;
      }
    }

    await prisma.$disconnect();
    return NextResponse.json({ ok: true, created, updated });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Vehicles in service POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
