import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const prisma = createPrisma();

    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: {
        customer: true,
        job: true,
        payments: true,
        agedDebt: true
      }
    });

    await prisma.$disconnect();

    if (!invoice) {
      return NextResponse.json(
        { error: 'Invoice not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(invoice);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Invoice GET error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const body = await req.json();
    const prisma = createPrisma();

    const invoice = await prisma.invoice.update({
      where: { id: parseInt(id) },
      data: {
        status: body.status || undefined,
        paymentMethod: body.paymentMethod || undefined,
        paymentDate: body.paymentDate ? new Date(body.paymentDate) : undefined,
        paymentNotes: body.paymentNotes || undefined,
      },
      include: {
        customer: true,
        job: true,
        payments: true,
      }
    });

    await prisma.$disconnect();
    return NextResponse.json(invoice);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Invoice PATCH error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const prisma = createPrisma();

    // Delete associated payment allocations first
    await prisma.paymentAllocation.deleteMany({
      where: { invoiceId: parseInt(id) }
    });

    // Delete associated payments
    await prisma.payment.deleteMany({
      where: { invoiceId: parseInt(id) }
    });

    // Delete associated aged debt
    await prisma.agedDebt.deleteMany({
      where: { invoiceId: parseInt(id) }
    });

    // Delete the invoice
    const invoice = await prisma.invoice.delete({
      where: { id: parseInt(id) }
    });

    // Clear invoiceId from the job
    if (invoice.jobId) {
      await prisma.job.update({
        where: { id: invoice.jobId },
        data: { invoiceId: null }
      });
    }

    await prisma.$disconnect();
    return NextResponse.json({ success: true, message: 'Invoice deleted' });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Invoice DELETE error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
