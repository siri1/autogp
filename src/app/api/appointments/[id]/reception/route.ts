import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * PATCH /api/appointments/:id/reception
 * Save car reception sheet data to an appointment
 *
 * Request body:
 * {
 *   mileageOnArrival: number,
 *   fuelLevel: string,
 *   vehicleCondition?: string,
 *   damageNotes?: string,
 *   damageMarkers?: Array<{ zone, type, severity, notes }>,
 *   receivedByName?: string,
 *   customerSignature?: string (base64),
 *   status?: 'RECEPCAO_CONFIRMADA' | 'RECEPCAO_CONCLUIDA' | ...
 *   receptionCompletedAt: ISO datetime
 * }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const prisma = createPrisma();
  const { id } = await params;

  try {
    const appointmentId = parseInt(id, 10);
    if (isNaN(appointmentId)) {
      return NextResponse.json(
        { error: 'Invalid appointment ID' },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Validate required fields
    if (
      body.mileageOnArrival === undefined ||
      !body.fuelLevel
    ) {
      return NextResponse.json(
        {
          error: 'Missing required fields: mileageOnArrival, fuelLevel',
        },
        { status: 400 }
      );
    }

    // Update appointment with reception data
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        mileageOnArrival: body.mileageOnArrival,
        fuelLevel: body.fuelLevel,
        vehicleCondition: body.vehicleCondition || null,
        damageNotes: body.damageNotes || null,
        damageMarkers: body.damageMarkers || null,
        receivedByName: body.receivedByName || null,
        customerSignature: body.customerSignature || null,
        status: body.status || undefined,
        receptionCompletedAt: body.receptionCompletedAt
          ? new Date(body.receptionCompletedAt)
          : null,
      },
    });

    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      message: 'Reception data saved successfully',
      appointment: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Reception save error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
