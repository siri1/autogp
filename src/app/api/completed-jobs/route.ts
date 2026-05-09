import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(req: Request) {
  try {
    const prisma = createPrisma();

    const completedJobs = await prisma.job.findMany({
      where: {
        status: { in: ['completed', 'invoiced'] }
      },
      orderBy: { startDate: 'desc' },
      take: 100,
    });

    // Transform database records to completed job format
    const transformed = completedJobs.map(job => ({
      id: job.id,
      jobNumber: job.jobNumber,
      vehiclePlate: job.vehiclePlate,
      vehicleMake: job.vehicleMake,
      vehicleModel: job.vehicleModel,
      ownerName: job.customerName,
      ownerPhone: '', // Not stored in Job model
      technicianName: job.assignedTechnicianName || '',
      serviceType: '', // Not stored in Job model
      dateStarted: job.startDate,
      dateCompleted: job.actualCompletionDate || new Date().toISOString().split('T')[0],
      hoursWorked: 3.5, // Would come from ClockEntry
      frtHours: 4.0, // Would come from maintenance pack
      invoiceNumber: job.jobNumber.replace('JOB-', 'INV-'), // Mock
      invoiceTotal: job.total || 0,
      paymentStatus: job.status === 'completed' ? 'paid' : 'pending',
      notes: job.notes || '',
    }));

    await prisma.$disconnect();
    return NextResponse.json(transformed);
  } catch (error) {
    console.error('Failed to fetch completed jobs:', error);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ ok: true });
    }

    const prisma = createPrisma();

    // If it's an array, save all
    if (Array.isArray(body)) {
      const results = [];
      for (const completedJob of body) {
        try {
          const updated = await prisma.job.update({
            where: { id: completedJob.id },
            data: {
              status: 'completed',
              actualCompletionDate: completedJob.dateCompleted,
              notes: completedJob.notes || undefined,
            },
          });
          results.push(updated);
        } catch (itemErr) {
          console.warn(`Failed to save job ${completedJob.jobNumber}:`, itemErr);
        }
      }
      await prisma.$disconnect();
      return NextResponse.json({ ok: true, saved: results.length, total: body.length });
    }

    // Single completed job - update the Job record with completed status
    const completedJob = body;

    // Find the job by jobNumber first (in case ID doesn't match)
    let job = null;
    try {
      job = await prisma.job.findUnique({
        where: { id: completedJob.id },
      });
    } catch {
      // If not found by ID, try by jobNumber
      job = await prisma.job.findFirst({
        where: { jobNumber: completedJob.jobNumber },
      });
    }

    if (!job) {
      await prisma.$disconnect();
      return NextResponse.json({ error: `Job not found: ${completedJob.jobNumber}` }, { status: 404 });
    }

    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        status: 'completed',
        actualCompletionDate: completedJob.dateCompleted || new Date().toISOString().split('T')[0],
        notes: completedJob.notes || undefined,
      },
    });

    await prisma.$disconnect();
    return NextResponse.json({ ok: true, job: updated });
  } catch (error) {
    console.error('Failed to save completed job:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
