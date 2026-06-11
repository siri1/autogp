import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import {
  createOrMergeJobFromQuotation,
  type CreateOrMergeResult
} from '@/lib/job-service';
import { generateJobNumber } from '@/lib/quotation-invoice';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { id } = await params;
    const quotationId = parseInt(id, 10);

    if (!quotationId || isNaN(quotationId)) {
      return NextResponse.json(
        { error: 'Invalid quotation ID' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const prisma = createPrisma();

    // 1. Fetch quotation from database
    const quotation = await prisma.quotation.findUnique({
      where: { id: quotationId }
    });

    if (!quotation) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Quotation not found' },
        { status: 404 }
      );
    }

    // 2. Validate quotation is in appropriate state
    if (quotation.status !== 'draft' && quotation.status !== 'sent') {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Cannot approve quotation with status "${quotation.status}". Only draft or sent quotations can be approved.`
        },
        { status: 400 }
      );
    }

    // 3. Generate job number
    const jobCount = await prisma.job.count();
    const jobNumber = generateJobNumber(jobCount);

    // 4. Call job service to create or merge
    const result: CreateOrMergeResult = await createOrMergeJobFromQuotation(
      quotation.id,
      {
        quotationNumber: quotation.quotationNumber,
        customerName: quotation.customerName,
        customerId: quotation.customerId,
        vehiclePlate: quotation.vehiclePlate,
        vehicleMake: quotation.vehicleMake,
        vehicleModel: quotation.vehicleModel,
        items: Array.isArray(quotation.items) ? quotation.items : [],
        subtotal: quotation.subtotal,
        vatAmount: quotation.vatAmount,
        total: quotation.total,
        notes: quotation.notes || undefined
      },
      jobNumber,
      prisma
    );

    // 5. Fetch the job to return complete details
    const job = await prisma.job.findUnique({
      where: { id: result.jobId }
    });

    await prisma.$disconnect();

    // 6. Build response based on action
    if (result.action === 'created') {
      return NextResponse.json(
        {
          action: 'created',
          job: {
            id: job?.id,
            jobNumber: job?.jobNumber,
            cardStatus: job?.cardStatus,
            customerName: job?.customerName,
            vehiclePlate: job?.vehiclePlate,
            total: job?.total,
            itemsCount: Array.isArray(job?.items) ? job.items.length : 0
          },
          quotationStatus: 'approved',
          message: `Job card ${result.jobNumber} created successfully for ${result.numberPlate}`
        },
        { status: 201 }
      );
    } else {
      return NextResponse.json(
        {
          action: 'merged',
          job: {
            id: job?.id,
            jobNumber: job?.jobNumber,
            cardStatus: job?.cardStatus,
            customerName: job?.customerName,
            vehiclePlate: job?.vehiclePlate,
            total: job?.total,
            itemsCount: Array.isArray(job?.items) ? job.items.length : 0
          },
          quotationStatus: 'merged',
          existingJob: {
            id: result.existingJobId,
            jobNumber: result.existingJobNumber,
            cardStatus: job?.cardStatus
          },
          mergeDetails: {
            mergedItemsCount: result.mergedItemsCount,
            newJobTotal: result.newTotal
          },
          message: `Items merged into existing job ${result.existingJobNumber} for ${result.numberPlate}`
        },
        { status: 200 }
      );
    }
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Quotation approve error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
