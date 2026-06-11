import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);

  try {
    const { id } = await params;
    const prisma = createPrisma();

    const payments = await prisma.payment.findMany({
      where: { invoiceId: parseInt(id) },
      orderBy: { paymentDate: 'desc' }
    });

    await prisma.$disconnect();
    return NextResponse.json(payments);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Payments GET error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const body = await req.json();
    const prisma = createPrisma();

    const { amount, method, paymentDate, notes } = body;

    // Validate required fields
    if (!amount || !method || !paymentDate) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Missing required fields: amount, method, paymentDate' },
        { status: 400 }
      );
    }

    // Validate amount
    const paymentAmount = parseFloat(amount);
    if (paymentAmount <= 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Payment amount must be greater than 0' },
        { status: 400 }
      );
    }

    // Fetch invoice
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { payments: true }
    });

    if (!invoice) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invoice not found' },
        { status: 404 }
      );
    }

    // Calculate total already paid
    const totalPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const outstandingBalance = Number(invoice.total) - totalPaid;

    // Validate payment doesn't exceed outstanding balance
    if (paymentAmount > outstandingBalance) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: `Payment amount (${paymentAmount}) exceeds outstanding balance (${outstandingBalance})` },
        { status: 400 }
      );
    }

    // Generate payment number
    const paymentCount = await prisma.payment.count();
    const paymentNumber = `PAY-${String(paymentCount + 1).padStart(6, '0')}`;

    // Generate receipt number
    const receiptNumber = `RCP-${new Date().getFullYear()}-${String(paymentCount + 1).padStart(5, '0')}`;

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        paymentNumber,
        invoiceId: parseInt(id),
        customerId: invoice.customerId,
        amount: parseFloat(amount),
        paymentDate: new Date(paymentDate),
        method,
        receiptNumber,
        notes: notes || null
      }
    });

    // Calculate new total paid
    const newTotalPaid = totalPaid + paymentAmount;
    const invoiceTotal = Number(invoice.total);
    const newStatus = newTotalPaid >= invoiceTotal ? 'PAID' : 'PARTIAL_PAYMENT';

    // Update invoice status if fully paid
    if (newStatus === 'PAID') {
      await prisma.invoice.update({
        where: { id: parseInt(id) },
        data: {
          status: 'PAID',
          paidAt: new Date(paymentDate)
        }
      });
    } else if (invoice.status === 'PENDING_PAYMENT') {
      // Mark as partially paid if it was pending
      await prisma.invoice.update({
        where: { id: parseInt(id) },
        data: { status: 'PARTIAL_PAYMENT' }
      });
    }

    await prisma.$disconnect();
    return NextResponse.json(
      {
        payment,
        newStatus,
        totalPaid: newTotalPaid,
        outstandingBalance: invoiceTotal - newTotalPaid
      },
      { status: 201 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Payment POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
