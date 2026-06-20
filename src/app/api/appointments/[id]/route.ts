import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * PATCH /api/appointments/:id
 * Update appointment with any status or field
 *
 * Request body:
 * {
 *   status?: AppointmentStatus,
 *   ...other fields to update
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

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: body,
    });

    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      appointment: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Appointment update error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
