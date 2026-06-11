import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();
    const invoices = await prisma.invoice.findMany({
      include: { customer: true, job: true },
      orderBy: { issuedAt: 'desc' }
    });
    await prisma.$disconnect();
    return NextResponse.json(invoices);
  } catch (e) {
    console.error('Invoices GET error:', e);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { jobId } = await req.json();
    const prisma = createPrisma();

    // Validate jobId
    if (!jobId) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Missing required field: jobId' },
        { status: 400 }
      );
    }

    // Fetch the job
    console.log('Creating invoice for jobId:', jobId, 'type:', typeof jobId);
    const parsedJobId = parseInt(jobId);
    console.log('Parsed jobId:', parsedJobId);

    const job = await prisma.job.findUnique({
      where: { id: parsedJobId }
    });

    console.log('Job lookup result:', job ? `Found job ${job.jobNumber}` : 'Job not found');

    // Fetch the customer separately
    let customer = null;
    if (job) {
      customer = await prisma.customer.findUnique({
        where: { id: job.customerId }
      });
    }

    if (!job) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Job not found (jobId: ${jobId})` },
        { status: 404 }
      );
    }

    // Validate job is COMPLETED (check both cardStatus enum and status string)
    const isCompleted = job.cardStatus === 'COMPLETED' || job.status === 'completed';
    if (!isCompleted) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Cannot invoice job with status ${job.cardStatus || job.status}. Job must be COMPLETED.` },
        { status: 400 }
      );
    }

    // Check if job already has an invoice
    if (job.invoiceId) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'This job has already been invoiced.' },
        { status: 400 }
      );
    }

    // Generate invoice number: INV-[YEAR]-[4-digit sequence]
    const currentYear = new Date().getFullYear();
    const invoiceCount = await prisma.invoice.count({
      where: {
        issuedAt: {
          gte: new Date(`${currentYear}-01-01`),
          lt: new Date(`${currentYear + 1}-01-01`)
        }
      }
    });
    const invoiceNumber = `INV-${currentYear}-${String(invoiceCount + 1).padStart(4, '0')}`;

    // Calculate due date
    const paymentTermsDays = customer?.paymentTermsDays || 30;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + paymentTermsDays);

    // Create invoice
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        jobId: job.id,
        customerId: job.customerId,
        customerName: job.customerName,
        jobNumber: job.jobNumber,
        vehicleReg: job.vehiclePlate,
        subtotal: job.subtotal,
        taxAmount: job.vatAmount,
        total: job.total,
        issuedAt: new Date(),
        dueDate,
        status: 'PENDING_PAYMENT'
      },
      include: { customer: true }
    });

    // Update job status to INVOICED
    await prisma.job.update({
      where: { id: job.id },
      data: {
        cardStatus: 'INVOICED',
        invoiceId: invoice.id,
        paymentStatus: 'unpaid'
      }
    });

    await prisma.$disconnect();
    return NextResponse.json(invoice, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Invoice POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
