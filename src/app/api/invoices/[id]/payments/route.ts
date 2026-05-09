import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

function generatePaymentNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `PAY-${year}${month}-${rand}`;
}

function generateReceiptNumber(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `REC-${year}${month}-${rand}`;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const { amount, method, reference, notes, paymentDate } = await req.json();
    const prisma = createPrisma();

    // Get invoice
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { allocations: true, job: true }
    });

    if (!invoice) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invoice not found' },
        { status: 404 }
      );
    }

    const paymentAmount = parseFloat(amount);

    // Validate payment amount is positive
    if (paymentAmount <= 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Payment amount must be greater than zero' },
        { status: 400 }
      );
    }

    // Validate payment amount doesn't exceed remaining balance
    const currentTotalPaid = Number(invoice.allocations?.reduce((sum, alloc) => sum + Number(alloc.amount), 0) || 0);
    const remainingBalance = Number(invoice.total) - currentTotalPaid;

    if (paymentAmount > remainingBalance) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Payment amount (${paymentAmount}) exceeds remaining balance (${remainingBalance})` },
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
        invoiceId: parseInt(id),
        customerId: invoice.customerId,
        amount: paymentAmount,
        paymentDate: new Date(paymentDate),
        method,
        reference: reference || null,
        receiptNumber: generateReceiptNumber(),
        notes: notes || null
      }
    });

    // Create full allocation to this invoice
    await prisma.paymentAllocation.create({
      data: {
        paymentId: payment.id,
        invoiceId: parseInt(id),
        jobId: invoice.jobId,
        amount: paymentAmount
      }
    });

    // Calculate total paid on this invoice
    const totalPayments = await prisma.paymentAllocation.aggregate({
      where: { invoiceId: parseInt(id) },
      _sum: { amount: true }
    });

    const totalPaid = Number(totalPayments._sum.amount || 0);
    const invoiceTotal = Number(invoice.total);

    // Update invoice status (use uppercase to match schema conventions)
    let newStatus: string;
    if (totalPaid >= invoiceTotal) {
      newStatus = 'PAID';
    } else if (totalPaid > 0) {
      newStatus = 'PARTIALLY_PAID';
    } else {
      newStatus = 'UNPAID';
    }

    await prisma.invoice.update({
      where: { id: parseInt(id) },
      data: { status: newStatus }
    });

    // Update or create customer account
    let customerAccount = await prisma.customerAccount.findUnique({
      where: { customerId: invoice.customerId }
    });

    if (!customerAccount) {
      customerAccount = await prisma.customerAccount.create({
        data: {
          customerId: invoice.customerId,
          creditLimit: 0
        }
      });
    }

    // Recalculate customer account balance
    const allInvoices = await prisma.invoice.findMany({
      where: { customerId: invoice.customerId },
      include: { allocations: true }
    });

    let totalOutstanding = 0;
    for (const inv of allInvoices) {
      const paid = inv.allocations.reduce((sum, alloc) => sum + Number(alloc.amount), 0);
      const outstanding = Number(inv.total) - paid;
      if (outstanding > 0) {
        totalOutstanding += outstanding;
      }
    }

    await prisma.customerAccount.update({
      where: { id: customerAccount.id },
      data: {
        totalOutstanding,
        lastPaymentDate: new Date()
      }
    });

    await prisma.$disconnect();

    return NextResponse.json(
      {
        payment,
        receiptNumber: payment.receiptNumber,
        invoiceStatus: newStatus
      },
      { status: 201 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Payment creation error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
