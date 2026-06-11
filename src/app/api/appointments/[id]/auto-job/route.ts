import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * POST /api/appointments/:id/auto-job
 * Manually triggers auto-creation of a Job from an Appointment
 *
 * Returns: { jobId, jobNumber, created: true }
 */
export async function POST(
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

    // Check if job already exists
    if (appointment.jobCardId) {
      return NextResponse.json(
        { error: `Job already exists for this appointment: ${appointment.jobCardId}` },
        { status: 409 }
      );
    }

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
    const jobNumber = `JOB-${yearMonth}-${String(lastNum + 1).padStart(4, '0')}`;

    // Create job from appointment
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

    // Update appointment with job reference
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { jobCardId: job.id },
    });

    await prisma.$disconnect();
    return NextResponse.json({
      jobId: job.id,
      jobNumber: job.jobNumber,
      created: true,
    });
  } catch (error) {
    await prisma.$disconnect();
    console.error('[API] Auto-job creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
