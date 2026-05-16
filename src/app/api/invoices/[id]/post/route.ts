import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const prisma = createPrisma();

    // Get invoice
    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { customer: true, job: true }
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
        { error: `Invoice status is ${invoice.status}. Can only post PENDING_PAYMENT invoices.` },
        { status: 400 }
      );
    }

    // Get customer
    const customer = invoice.customer;
    const creditLimit = Number(customer.creditLimit);
    const currentBalance = Number(customer.currentBalance);
    const invoiceTotal = Number(invoice.total);

    // Check credit limit
    const newBalance = currentBalance + invoiceTotal;
    if (newBalance > creditLimit) {
      const available = creditLimit - currentBalance;
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: 'Credit limit exceeded',
          details: {
            creditLimit: creditLimit.toFixed(2),
            currentBalance: currentBalance.toFixed(2),
            available: Math.max(0, available).toFixed(2),
            required: invoiceTotal.toFixed(2),
            proposedNewBalance: newBalance.toFixed(2)
          }
        },
        { status: 422 }
      );
    }

    // Update invoice status to POSTED_TO_ACCOUNT
    const updatedInvoice = await prisma.invoice.update({
      where: { id: parseInt(id) },
      data: {
        status: 'POSTED_TO_ACCOUNT'
      }
    });

    // Update customer balance
    const paymentTermsDays = customer.paymentTermsDays || 30;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + paymentTermsDays);

    await prisma.customer.update({
      where: { id: customer.id },
      data: {
        currentBalance: {
          increment: invoiceTotal
        }
      }
    });

    // Create AgedDebt record
    await prisma.agedDebt.create({
      data: {
        invoiceId: parseInt(id),
        customerId: customer.id,
        amountDue: invoiceTotal,
        dueDate: dueDate,
        status: 'OUTSTANDING'
      }
    });

    await prisma.$disconnect();

    return NextResponse.json({
      success: true,
      invoice: updatedInvoice,
      invoiceStatus: 'POSTED_TO_ACCOUNT',
      newBalance: newBalance.toFixed(2),
      dueDate: dueDate.toISOString().split('T')[0]
    }, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Credit posting error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
