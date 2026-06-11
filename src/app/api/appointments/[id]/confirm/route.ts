import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * PATCH /api/appointments/:id/confirm
 * Confirms an appointment (status: PENDING → CONFIRMED)
 *
 * Returns: { confirmed: true, appointment: {...} }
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

    // Find appointment
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: 'Appointment not found' },
        { status: 404 }
      );
    }

    // Validate state machine: PENDING → CONFIRMED
    if (appointment.status !== 'PENDING') {
      return NextResponse.json(
        { error: `Cannot confirm appointment with status ${appointment.status}. Must be PENDING.` },
        { status: 409 }
      );
    }

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'CONFIRMED',
        confirmedAt: new Date(),
      },
    });

    await prisma.$disconnect();
    return NextResponse.json({
      confirmed: true,
      appointment: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Appointment confirm error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
