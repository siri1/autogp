import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

/**
 * Comprehensive job closure pre-flight check
 * Returns detailed information about all gates and blockers
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({
      ok: false,
      error: 'Database not configured'
    });
  }

  try {
    const { id } = await params;
    const { jobNumber } = await req.json();

    if (!jobNumber && !id) {
      return NextResponse.json({
        ok: false,
        error: 'Either jobNumber or job id is required'
      }, { status: 400 });
    }

    const prisma = createPrisma();

    // 1. Find the job (or create if doesn't exist)
    let job = null;
    if (id && id !== 'new') {
      job = await prisma.job.findUnique({
        where: { id: parseInt(id) },
        include: { invoice: true }
      });
    } else if (jobNumber) {
      job = await prisma.job.findFirst({
        where: { jobNumber },
        include: { invoice: true }
      });
    }

    // If job doesn't exist, auto-create a minimal one to allow closure flow
    if (!job && jobNumber) {
      console.log(`Job ${jobNumber} not found. Creating minimal job record for closure.`);
      job = await prisma.job.create({
        data: {
          jobNumber,
          customerId: 0,
          customerName: 'Unknown',
          vehicleMake: '',
          vehicleModel: '',
          vehiclePlate: '',
          startDate: new Date().toISOString().split('T')[0],
          estimatedCompletionDate: new Date().toISOString().split('T')[0],
          status: 'pending',
          cardStatus: 'CHECKED_IN',
        },
        include: { invoice: true }
      });
    }

    if (!job) {
      await prisma.$disconnect();
      return NextResponse.json({
        ok: false,
        error: `Job not found and could not be created: ${jobNumber || id}`,
        gates: {
          jobExists: false,
          customerExists: null,
          itemsPresent: null,
          invoiceExists: null,
          invoiceStatus: null,
          quotationStatus: null,
          allGatesPass: false
        }
      }, { status: 404 });
    }

    // 2. Check customer
    let customer = null;
    let customerExists = false;
    if (job.customerId) {
      customer = await prisma.customer.findUnique({
        where: { id: job.customerId }
      });
      customerExists = !!customer;
    }

    // 3. Check items
    const items = Array.isArray(job.items) ? job.items :
                  typeof job.items === 'string' ? JSON.parse(job.items) : [];
    const itemsPresent = items.length > 0;

    // 4. Check invoice
    let invoice = job.invoice;
    if (!invoice && job.invoiceId) {
      invoice = await prisma.invoice.findUnique({
        where: { id: job.invoiceId }
      });
    }
    const invoiceExists = !!invoice;
    const invoiceStatus = invoice?.status || null;

    // 5. Check linked quotation (if any)
    let quotation = null;
    let quotationStatus = null;
    if (job.quotationId) {
      quotation = await prisma.quotation.findUnique({
        where: { id: job.quotationId }
      });
      quotationStatus = quotation?.status || null;
    }

    // 6. Check required fields
    const completionDateMissing = !job.actualCompletionDate;

    // 7. Evaluate all gates
    const gates = {
      jobExists: true,
      jobCardStatus: job.cardStatus,
      customerExists,
      customerName: customer?.name || null,
      itemsPresent,
      itemsCount: items.length,
      invoiceExists,
      invoiceNumber: invoice?.invoiceNumber || null,
      invoiceStatus,
      quotationStatus,
      requiredFieldsPresent: {
        technicianAssigned: !!job.assignedTechnicianId,
        completionDate: !!job.actualCompletionDate,
        mileageEntry: !!job.mileageAtEntry
      },
      allGatesPass: false
    };

    // Determine if closure is allowed
    const blockers = [];
    const warnings = [];

    if (job.cardStatus === 'INVOICED' || job.cardStatus === 'PAID' || job.cardStatus === 'PARTIALLY_PAID') {
      blockers.push('Job is already invoiced or paid');
    }

    if (!customerExists) {
      blockers.push('Customer record not found');
    }

    if (completionDateMissing) {
      blockers.push('Completion date must be set before closure');
    }

    if (!itemsPresent) {
      warnings.push('Job has no items (will be invoiced with 0 AOA)');
    }

    if (!invoiceExists) {
      warnings.push('Invoice will be auto-created on closure');
    }

    if (!job.assignedTechnicianId) {
      warnings.push('No technician assigned');
    }

    gates.allGatesPass = blockers.length === 0;

    await prisma.$disconnect();

    return NextResponse.json({
      ok: gates.allGatesPass,
      job: {
        id: job.id,
        jobNumber: job.jobNumber,
        customerName: customer?.name,
        vehiclePlate: job.vehiclePlate,
        cardStatus: job.cardStatus,
        subtotal: job.subtotal,
        total: job.total
      },
      gates,
      blockers,
      warnings,
      canClose: gates.allGatesPass
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job closure check error:', errorMsg);
    return NextResponse.json({
      ok: false,
      error: errorMsg,
      gates: {
        jobExists: false,
        customerExists: null,
        itemsPresent: null,
        invoiceExists: null,
        invoiceStatus: null,
        quotationStatus: null,
        allGatesPass: false
      }
    }, { status: 500 });
  }
}
