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

    // Auto-create job on IN_PROGRESS if not already created
    let jobId: number | null = null;
    let jobNumber: string | null = null;

    if (newStatus === 'IN_PROGRESS' && !appointment.jobCardId) {
      try {
        // Generate job number: JOB-YYYYMM-NNNN
        const now = new Date();
        const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const lastJob = await prisma.job.findFirst({
          where: {
            jobNumber: { startsWith: `JOB-${yearMonth}` },
          },
          orderBy: { jobNumber: 'desc' },
          select: { jobNumber: true },
        });

        const lastNum = lastJob ? parseInt(lastJob.jobNumber.split('-')[2], 10) : 0;
        jobNumber = `JOB-${yearMonth}-${String(lastNum + 1).padStart(4, '0')}`;

        // Create job
        const job = await prisma.job.create({
          data: {
            jobNumber,
            customerId: appointment.customerId,
            customerName: appointment.customerName,
            vehicleMake: appointment.vehicleMake,
            vehicleModel: appointment.vehicleModel,
            vehiclePlate: appointment.vehiclePlate,
            startDate: new Date().toISOString().split('T')[0],
            estimatedCompletionDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            assignedTechnicianId: appointment.assignedTechnicianId || undefined,
            assignedTechnicianName: appointment.assignedTechnicianName || undefined,
            serviceAdvisorId: appointment.serviceAdvisorId || undefined,
            serviceAdvisorName: appointment.serviceAdvisorName || undefined,
            notes: appointment.notes || undefined,
          },
        });

        jobId = job.id;
        updateData.jobCardId = job.id;
      } catch (jobError) {
        console.error('[API] Error creating job:', jobError);
        // Log but don't fail the status update
      }
    }

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: updateData,
    });

    const response: any = {
      status: newStatus,
      appointment: updated,
    };

    if (jobId && jobNumber) {
      response.jobId = jobId;
      response.jobNumber = jobNumber;
      response.message = `Job ${jobNumber} created automatically`;
    }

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
