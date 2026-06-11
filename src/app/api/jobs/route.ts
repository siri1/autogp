import { NextResponse } from 'next/server';
import { SAMPLE_JOBS } from '@/lib/quotation-invoice';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_JOBS);
  try {
    const prisma = createPrisma();
    const rows = await prisma.job.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(rows.length ? rows : SAMPLE_JOBS);
  } catch {
    return NextResponse.json(SAMPLE_JOBS);
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const jobData = await req.json();
    const prisma = createPrisma();

    // Validate required fields
    if (!jobData.jobNumber || !jobData.customerId || !jobData.customerName) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Missing required fields: jobNumber, customerId, customerName' },
        { status: 400 }
      );
    }

    // Check customer account status - prevent jobs if suspended
    const customerAccount = await prisma.customerAccount.findUnique({
      where: { customerId: jobData.customerId }
    });

    if (customerAccount?.accountStatus === 'SUSPENDED') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Cannot create job: Customer account is suspended. Credit limit exceeded.' },
        { status: 403 }
      );
    }

    // Check for existing job with same jobNumber (duplicate prevention)
    const existingJob = await prisma.job.findUnique({
      where: { jobNumber: jobData.jobNumber }
    });

    if (existingJob) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Job with this job number already exists' },
        { status: 409 }
      );
    }

    // Check for active job with same plate
    const activeJobForPlate = await prisma.job.findFirst({
      where: {
        vehiclePlate: { equals: jobData.vehiclePlate, mode: 'insensitive' },
        cardStatus: { notIn: ['INVOICED', 'PAID'] }
      },
      select: {
        jobNumber: true,
        cardStatus: true
      }
    });

    if (activeJobForPlate) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Plate ${jobData.vehiclePlate} already has active job ${activeJobForPlate.jobNumber} (${activeJobForPlate.cardStatus})`
        },
        { status: 409 }
      );
    }

    // Create job with default cardStatus
    const job = await prisma.job.create({
      data: {
        ...jobData,
        cardStatus: jobData.cardStatus || 'CHECKED_IN'
      }
    });

    await prisma.$disconnect();
    return NextResponse.json(job, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
