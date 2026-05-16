import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { SAMPLE_JOBS } from '@/lib/quotation-invoice';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ jobs: [] });

  try {
    const prisma = createPrisma();

    // Get all jobs that are ready to invoice:
    // - Either cardStatus is COMPLETED OR status is 'completed'
    // - AND have not been invoiced yet (invoiceId is null)
    const jobs = await prisma.job.findMany({
      where: {
        invoiceId: null,
        OR: [
          { cardStatus: 'COMPLETED' },
          { status: 'completed' }
        ]
      },
      orderBy: { startDate: 'desc' }
    });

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
