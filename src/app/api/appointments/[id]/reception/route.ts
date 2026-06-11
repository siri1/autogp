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
 *   vehicleCondition: string,
 *   damageNotes?: string,
 *   receivedByName: string,
 *   customerSignature?: string (base64),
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
      !body.fuelLevel ||
      !body.vehicleCondition ||
      !body.receivedByName
    ) {
      return NextResponse.json(
        {
          error:
            'Missing required fields: mileageOnArrival, fuelLevel, vehicleCondition, receivedByName',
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
        vehicleCondition: body.vehicleCondition,
        damageNotes: body.damageNotes || null,
        receivedByName: body.receivedByName,
        customerSignature: body.customerSignature || null,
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
