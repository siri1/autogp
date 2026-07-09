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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const { amount, method, reference, paymentDate } = await req.json();
    const prisma = createPrisma();

    // Get invoice
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { job: true, customer: true }
    });

    if (!invoice) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invoice not found' },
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

    // Atomic transaction: payment + balance update + aged debt reconciliation
    const result = await prisma.$transaction(async (tx) => {
      const paymentNumber = generatePaymentNumber();
      const receiptNumber = generateReceiptNumber();

      // 1. Create payment
      const payment = await tx.payment.create({
        data: {
          paymentNumber,
          invoiceId: parseInt(id),
          customerId: invoice.customerId,
          amount: invoiceTotal,
          paymentDate: new Date(paymentDate),
          method,
          reference: reference || null,
          receiptNumber,
          notes: null
        }
      });

      // 2. Create payment allocation
      await tx.paymentAllocation.create({
        data: {
          paymentId: payment.id,
          invoiceId: parseInt(id),
          jobId: invoice.job.id,
          amount: invoiceTotal
        }
      });

      // 3. Update invoice status to PAID
      const updatedInvoice = await tx.invoice.update({
        where: { id: parseInt(id) },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentMethod: method,
          paymentReference: reference || null
        }
      });

      // 4. Update job status to PAID
      await tx.job.update({
        where: { id: invoice.job.id },
        data: {
          cardStatus: 'PAID',
          paymentStatus: 'paid'
        }
      });

      // 5. Decrement customer balance (reverse the charge posted to account)
      await tx.customer.update({
        where: { id: invoice.customerId },
        data: {
          currentBalance: {
            decrement: invoiceTotal
          }
        }
      });

      // 6. Update AgedDebt status to SETTLED
      const agedDebt = await tx.agedDebt.findUnique({
        where: { invoiceId: parseInt(id) }
      });

      if (agedDebt) {
        await tx.agedDebt.update({
          where: { id: agedDebt.id },
          data: {
            status: 'SETTLED'
          }
        });
      }

      return { payment, updatedInvoice, receiptNumber };
    });

    await prisma.$disconnect();

    return NextResponse.json({
      success: true,
      payment: result.payment,
      receiptNumber: result.receiptNumber,
      invoiceStatus: 'PAID',
      newCustomerBalance: Number(invoice.customer.currentBalance) - invoiceTotal
    }, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Cash payment error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
