import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

function generatePaymentNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `PAY-${year}${month}-${rand}`;
}

function generateReceiptNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `REC-${year}${month}-${rand}`;
}

/**
 * POST /api/invoices/by-job/[jobId]/pay
 * Find invoice by job ID and process payment
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { jobId } = await params;
    const { amount, method, reference, paymentDate } = await req.json();
    const prisma = createPrisma();

    // Find invoice by job ID
    const invoice = await prisma.invoice.findFirst({
      where: { jobId: parseInt(jobId) },
      include: { job: true, customer: true }
    });

    if (!invoice) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invoice not found for this job' },
        { status: 404 }
      );
    }

    // Validate invoice is PENDING_PAYMENT
    if (invoice.status !== 'PENDING_PAYMENT') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Invoice status is ${invoice.status}. Can only pay PENDING_PAYMENT invoices.` },
        { status: 400 }
      );
    }

    const amountTendered = parseFloat(amount);
    const invoiceTotal = Number(invoice.total);

    // Validate amountTendered >= invoice.total
    if (amountTendered < invoiceTotal) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Amount tendered (${amountTendered}) must be at least ${invoiceTotal} to cover the invoice.` },
        { status: 400 }
      );
    }

    // Validate payment date is not in the future
    const paymentDateObj = new Date(paymentDate);
    if (paymentDateObj > new Date()) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Payment date cannot be in the future' },
        { status: 400 }
      );
    }

    // Create payment
    const payment = await prisma.payment.create({
      data: {
        paymentNumber: generatePaymentNumber(),
        invoiceId: invoice.id,
        customerId: invoice.customerId,
        amount: invoiceTotal,
        paymentDate: new Date(paymentDate),
        method,
        reference: reference || null,
        receiptNumber: generateReceiptNumber(),
        notes: null
      }
    });

    // Create payment allocation
    await prisma.paymentAllocation.create({
      data: {
        paymentId: payment.id,
        invoiceId: invoice.id,
        jobId: invoice.jobId,
        amount: invoiceTotal
      }
    });

    // Update invoice status to PAID
    const updatedInvoice = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: 'PAID',
        paidAt: new Date(),
        paymentMethod: method,
        paymentReference: reference || null
      }
    });

    // Update job status to PAID
    await prisma.job.update({
      where: { id: invoice.jobId },
      data: {
        cardStatus: 'PAID',
        paymentStatus: 'paid'
      }
    });

    await prisma.$disconnect();

    return NextResponse.json({
      success: true,
      payment,
      receiptNumber: payment.receiptNumber,
      invoiceStatus: 'PAID'
    }, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Payment error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
