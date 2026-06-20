import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * PATCH /api/appointments/:id/status
 * Transitions appointment status with state machine validation
 *
 * Query params:
 * - newStatus: one of PENDING, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED, NO_SHOW
 *
 * On IN_PROGRESS: Auto-creates a Job if one doesn't exist
 * Returns: { status: newStatus, jobId?: number, jobNumber?: string }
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

    const { searchParams } = new URL(request.url);
    const newStatus = searchParams.get('newStatus') as string | null;

    if (!newStatus) {
      return NextResponse.json(
        { error: 'newStatus query parameter is required' },
        { status: 400 }
      );
    }

    const validStatuses = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
    if (!validStatuses.includes(newStatus)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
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

    // Validate state machine transitions
    const validTransitions: Record<string, string[]> = {
      PENDING: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
      IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
      COMPLETED: ['CANCELLED'],
      CANCELLED: [],
      NO_SHOW: [],
    };

    if (!validTransitions[appointment.status]?.includes(newStatus)) {
      return NextResponse.json(
        { error: `Cannot transition from ${appointment.status} to ${newStatus}` },
        { status: 409 }
      );
    }

    // Prepare update data
    const updateData: any = {
      status: newStatus,
    };

    if (newStatus === 'CONFIRMED') {
      updateData.confirmedAt = new Date();
    } else if (newStatus === 'IN_PROGRESS') {
      updateData.startedAt = new Date();
    } else if (newStatus === 'COMPLETED') {
      updateData.completedAt = new Date();
    }

    // REMOVED: Automatic job creation
    // Job creation must ONLY happen via explicit manual "Criar Ordem de Serviço" button
    // See: /api/appointments/[id]/auto-job or /api/jobs POST endpoint

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: updateData,
    });

    const response: any = {
      status: newStatus,
      appointment: updated,
    };

    await prisma.$disconnect();
    return NextResponse.json(response);
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Appointment status update error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
