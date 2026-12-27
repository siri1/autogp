import { NextRequest, NextResponse } from 'next/server';
import { SAMPLE_JOBS } from '@/lib/quotation-invoice';
import createPrisma from '@/lib/db';
import { successResponse, listResponse, errorResponse } from '@/lib/response';
import { getPaginationParams } from '@/lib/pagination';
import { CreateJobSchema } from '@/lib/schemas';
import { validateRequestBody } from '@/middleware/validation';
import { getAuditService, getAuthUserFromRequest } from '@/lib/audit-utils';
import { withTransaction } from '@/lib/transaction';
import { saveJobList } from '@/lib/save-jobs';

export async function GET(req: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(successResponse(SAMPLE_JOBS));
  }

  try {
    const prisma = createPrisma();
    const { page, pageSize, skip, take } = getPaginationParams(req);

    const [rows, total] = await Promise.all([
      prisma.job.findMany({
        where: { deletedAt: null },
        skip,
        take,
        orderBy: { id: 'asc' },
      }),
      prisma.job.count({ where: { deletedAt: null } }),
    ]);

    await prisma.$disconnect();

    return NextResponse.json(
      listResponse(rows, total, page, pageSize)
    );
  } catch (error) {
    console.error('GET /api/jobs error:', error);
    return NextResponse.json(
      errorResponse('Failed to fetch jobs', 'FETCH_ERROR'),
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(successResponse({ ok: true }), { status: 201 });
  }

  // the list screens send every job at once
  const body = await req.clone().json().catch(() => null);
  if (Array.isArray(body)) {
    try {
      const result = await saveJobList(body);
      return NextResponse.json(
        result.rejected.length
          ? { ...errorResponse(`Jobs not saved: ${result.rejected.join(', ')}`, 'JOB_SAVE_ERROR'), saved: result.saved }
          : successResponse(result),
        { status: result.rejected.length ? 400 : 200 }
      );
    } catch (error) {
      console.error('Job list save error:', error);
      return NextResponse.json(errorResponse('Failed to save jobs', 'JOB_SAVE_ERROR'), { status: 500 });
    }
  }

  // 1. Validate input
  const validation = await validateRequestBody(req, CreateJobSchema);
  if (!validation.valid) {
    return validation.response;
  }

  const jobData = validation.data as any;
  const auditService = await getAuditService();
  const user = getAuthUserFromRequest(req);

  try {
    // 2. Create job with transaction
    const job = await withTransaction(async (prisma) => {
      // Validate required fields
      if (!jobData.jobNumber || !jobData.customerId || !jobData.customerName) {
        throw new Error(
          'Missing required fields: jobNumber, customerId, customerName'
        );
      }

      // Check customer account status
      const customerAccount = await prisma.customerAccount.findUnique({
        where: { customerId: jobData.customerId },
      });

      if (customerAccount?.accountStatus === 'SUSPENDED') {
        throw new Error(
          'Cannot create job: Customer account is suspended. Credit limit exceeded.'
        );
      }

      // Check for duplicate job
      const existingJob = await prisma.job.findUnique({
        where: { jobNumber: jobData.jobNumber },
      });

      if (existingJob) {
        throw new Error('Job with this job number already exists');
      }

      // Check for active job with same plate
      const activeJobForPlate = await prisma.job.findFirst({
        where: {
          vehiclePlate: { equals: jobData.vehiclePlate, mode: 'insensitive' },
          cardStatus: { notIn: ['INVOICED', 'PAID'] },
        },
        select: {
          jobNumber: true,
          cardStatus: true,
        },
      });

      if (activeJobForPlate) {
        throw new Error(
          `Plate ${jobData.vehiclePlate} already has active job ${activeJobForPlate.jobNumber} (${activeJobForPlate.cardStatus})`
        );
      }

      // Create job
      const job = await prisma.job.create({
        data: {
          ...jobData,
          cardStatus: jobData.cardStatus || 'CHECKED_IN',
        },
      });

      return job;
    });

    // 3. Log creation
    await auditService.logCreate(
      req,
      'Job',
      job.id,
      job as any,
      user?.id || null,
      user?.name || null
    );

    // 4. Return response
    return NextResponse.json(successResponse(job), { status: 201 });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('Job POST error:', errorMsg);
    return NextResponse.json(
      errorResponse(errorMsg, 'JOB_CREATE_ERROR'),
      { status: 400 }
    );
  }
}
