import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();
    const invoices = await prisma.invoice.findMany({
      orderBy: { dateIssued: 'desc' }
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
    const invoiceData = await req.json();
    const prisma = createPrisma();

    // Validate invoice data
    if (!invoiceData.invoiceNumber || !invoiceData.jobId || !invoiceData.customerId || !invoiceData.jobNumber) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Missing required fields: invoiceNumber, jobId, customerId, jobNumber' },
        { status: 400 }
      );
    }

    // Validate that job exists and is COMPLETED
    const job = await prisma.job.findUnique({
      where: { id: invoiceData.jobId }
    });

    if (!job) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    if (job.cardStatus !== 'COMPLETED') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Cannot invoice job with status ${job.cardStatus}. Job must be COMPLETED.` },
        { status: 400 }
      );
    }

    // Validate dueDate is in the future
    const dueDate = new Date(invoiceData.dueDate);
    if (dueDate <= new Date()) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Due date must be in the future' },
        { status: 400 }
      );
    }

    // Create invoice
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: invoiceData.invoiceNumber,
        jobId: invoiceData.jobId,
        customerId: invoiceData.customerId,
        customerName: invoiceData.customerName,
        jobNumber: invoiceData.jobNumber,
        vehicleReg: invoiceData.vehicleReg || '',
        subtotal: invoiceData.subtotal || invoiceData.amount || 0,
        taxAmount: invoiceData.taxAmount || 0,
        total: invoiceData.total || 0,
        dueDate: dueDate,
        status: 'UNPAID'
      }
    });

    // Update job status to INVOICED and link invoice
    await prisma.job.update({
      where: { id: invoiceData.jobId },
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
