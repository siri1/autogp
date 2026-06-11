import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { SAMPLE_JOBS } from '@/lib/quotation-invoice';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ jobs: [] });

  try {
    const prisma = createPrisma();

    // Get all jobs that are ready for invoicing:
    // - cardStatus is COMPLETED (waiting to be invoiced) OR INVOICED (invoice created but not paid)
    // - Include both invoiced jobs and completed jobs that haven't been invoiced yet
    console.log('Fetching jobs ready for invoicing...');
    const jobs = await prisma.job.findMany({
      where: {
        OR: [
          // Jobs completed but not yet invoiced
          {
            cardStatus: 'COMPLETED',
            invoiceId: null
          },
          // Jobs that have been invoiced but invoice hasn't been created/sent yet
          // OR jobs with pending/unpaid invoices
          {
            cardStatus: 'INVOICED',
            invoiceId: { not: null }
          }
        ]
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            issuedAt: true,
            dueDate: true
          }
        }
      },
      orderBy: { startDate: 'desc' }
    });

    console.log(`Found ${jobs.length} jobs ready for invoicing`);

    // Check if ANY jobs exist in database
    const jobCount = await prisma.job.count();

    // Only show sample data if the entire job table is empty (demo mode)
    const jobsToProcess = jobs.length > 0
      ? jobs
      : jobCount === 0
        ? SAMPLE_JOBS.filter(j => j.status === 'completed' && !j.invoiceNumber)
        : [];

    // Fetch customers for these jobs (only if we have database jobs)
    const customerIds = jobs.length > 0 ? [...new Set(jobs.map(j => j.customerId))] : [];
    const customers = customerIds.length > 0 ? await prisma.customer.findMany({
      where: { id: { in: customerIds } }
    }) : [];
    const customerMap = new Map(customers.map(c => [c.id, c]));

    // Transform jobs to match the spec response shape
    const formattedJobs = jobsToProcess.map((job) => {
      const customer = customerMap.get(job.customerId);

      // Parse items JSON to extract parts and labour
      const items = Array.isArray(job.items) ? job.items : [];

      const parts = items
        .filter((item: any) => !item.isLabor && (item.type === 'part' || !item.type))
        .map((item: any) => ({
          description: item.description || item.name || '',
          qty: item.quantity || 1,
          unitPrice: Number(item.unitPrice || item.price || 0),
          lineTotal: Number(item.lineTotal || (item.quantity || 1) * (item.unitPrice || item.price || 0))
        }));

      const labour = items
        .filter((item: any) => item.isLabor || item.type === 'labour')
        .map((item: any) => ({
          description: item.description || '',
          hours: Number(item.hours || item.quantity || 0),
          rate: Number(item.rate || item.unitPrice || 0),
          lineTotal: Number(item.lineTotal || (item.hours || item.quantity || 0) * (item.rate || item.unitPrice || 0))
        }));

      return {
        id: String(job.id),
        jobNumber: job.jobNumber,
        cardStatus: job.cardStatus,
        invoiceId: job.invoiceId,
        invoice: job.invoice ? {
          id: job.invoice.id,
          invoiceNumber: job.invoice.invoiceNumber,
          status: job.invoice.status,
          issuedAt: job.invoice.issuedAt,
          dueDate: job.invoice.dueDate
        } : null,
        customer: {
          id: String(job.customerId),
          name: job.customerName,
          customerType: customer?.customerType || 'CASH',
          creditLimit: Number(customer?.creditLimit || 0),
          currentBalance: Number(customer?.currentBalance || 0),
          paymentTermsDays: customer?.paymentTermsDays || 30
        },
        vehicle: {
          plate: job.vehiclePlate,
          make: job.vehicleMake,
          model: job.vehicleModel
        },
        parts,
        labour,
        subtotal: Number(job.subtotal),
        vatAmount: Number(job.vatAmount),
        total: Number(job.total)
      };
    });

    await prisma.$disconnect();
    return NextResponse.json({ jobs: formattedJobs });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Pending invoices error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
