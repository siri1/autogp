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

    // Get or create customer account
    let customerAccount = await prisma.customerAccount.findUnique({
      where: { customerId }
    });

    if (!customerAccount) {
      customerAccount = await prisma.customerAccount.create({
        data: {
          customerId,
          creditLimit: 0
        }
      });
    }

    // Fetch all invoices for customer with payment allocations
    const invoices = await prisma.invoice.findMany({
      where: { customerId },
      include: { allocations: true },
      orderBy: { dateIssued: 'desc' }
    });

    // Calculate totals
    let totalOutstanding = 0;
    const invoiceDetails = invoices.map(inv => {
      const totalPaid = inv.allocations.reduce((sum, alloc) => sum + Number(alloc.amount), 0);
      const outstanding = Number(inv.total) - totalPaid;
      if (outstanding > 0) {
        totalOutstanding += outstanding;
      }
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        total: Number(inv.total),
        totalPaid,
        outstanding,
        status: inv.status,
        dateIssued: inv.dateIssued,
        dueDate: inv.dueDate
      };
    });

    // Calculate available credit
    const usedCredit = totalOutstanding;
    const availableCredit = Math.max(0, Number(customerAccount.creditLimit) - usedCredit);

    // Determine account status based on outstanding and overdue invoices
    const now = new Date();
    const overdueInvoices = invoiceDetails.filter(
      inv => new Date(inv.dueDate) < now && inv.outstanding > 0
    );
    const hasOverdue = overdueInvoices.length > 0;

    let accountStatus = customerAccount.accountStatus || 'current';
    if (hasOverdue) {
      accountStatus = 'overdue';
    }
    const creditLimitNum = Number(customerAccount.creditLimit);
    if (usedCredit >= creditLimitNum && creditLimitNum > 0) {
      accountStatus = 'suspended';
    }

    await prisma.$disconnect();

    return NextResponse.json({
      account: {
        ...customerAccount,
        accountStatus,
        totalOutstanding,
        usedCredit,
        availableCredit
      },
      invoices: invoiceDetails,
      summary: {
        totalInvoices: invoices.length,
        totalAmount: invoices.reduce((sum, inv) => sum + Number(inv.total), 0),
        totalPaid: invoices.reduce(
          (sum, inv) => sum + inv.allocations.reduce((s, a) => s + Number(a.amount), 0),
          0
        ),
        overdueCount: overdueInvoices.length,
        overdueAmount: overdueInvoices.reduce((sum, inv) => sum + inv.outstanding, 0)
      }
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Customer account fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const customerId = parseInt(id);
    const { creditLimit, accountStatus } = await req.json();
    const prisma = createPrisma();

    // Get or create account
    let customerAccount = await prisma.customerAccount.findUnique({
      where: { customerId }
    });

    if (!customerAccount) {
      customerAccount = await prisma.customerAccount.create({
        data: {
          customerId,
          creditLimit: creditLimit || 0,
          accountStatus: accountStatus || 'current'
        }
      });
    } else {
      customerAccount = await prisma.customerAccount.update({
        where: { customerId },
        data: {
          ...(creditLimit !== undefined && { creditLimit }),
          ...(accountStatus !== undefined && { accountStatus })
        }
      });
    }

    await prisma.$disconnect();

    return NextResponse.json(customerAccount);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Customer account update error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
