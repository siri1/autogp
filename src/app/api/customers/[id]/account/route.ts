import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json(null);

  try {
    const { id } = await params;
    const customerId = parseInt(id);
    const prisma = createPrisma();

    // Get customer with credit info
    const customer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!customer) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Customer not found' },
        { status: 404 }
      );
    }

    // Fetch invoices with aged debt info
    const invoices = await prisma.invoice.findMany({
      where: { customerId },
      orderBy: { issuedAt: 'desc' }
    });

    // Get aged debt records for outstanding amounts
    const agedDebts = await prisma.agedDebt.findMany({
      where: { customerId }
    });

    await prisma.$disconnect();

    return NextResponse.json({
      creditLimit: Number(customer.creditLimit),
      currentBalance: Number(customer.currentBalance),
      paymentTermsDays: customer.paymentTermsDays,
      customerType: customer.customerType,
      invoices,
      agedDebts
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Customer account fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}