import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * PATCH /api/jobs/:id/reception
 * Save vehicle reception sheet data with damage markers to a job record
 *
 * Request body:
 * {
 *   mileageOnArrival: number,
 *   fuelLevel: string,
 *   vehicleCondition: string,
 *   damageMarkers: Array<{ zone: string, type: string, severity: string, notes: string }>,
 *   receivedByName: string,
 *   customerSignature?: string (base64)
 * }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const prisma = createPrisma();
  const { id } = await params;

  try {
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(
        { error: 'Invalid job ID' },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Validate required fields
    if (
      body.mileageOnArrival === undefined ||
      !body.fuelLevel ||
      !body.receivedByName
    ) {
      return NextResponse.json(
        {
          error: 'Missing required fields: mileageOnArrival, fuelLevel, receivedByName',
        },
        { status: 400 }
      );
    }

    // Update job with reception data
    const updated = await prisma.job.update({
      where: { id: jobId },
      data: {
        mileageAtEntry: body.mileageOnArrival,
        fuelLevelOnArrival: body.fuelLevel,
        damageMarkers: body.damageMarkers || [],
        notes: body.vehicleCondition ? `${body.vehicleCondition}\n${body.notes || ''}` : body.notes,
      },
    });

    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      message: 'Reception data saved successfully',
      job: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Job reception save error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
