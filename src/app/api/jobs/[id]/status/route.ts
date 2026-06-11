import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    console.log('Job status update - ID from params:', id);
    const {
      status,
      jobNumber,
      customerName,
      customerPhone,
      vehicleMake,
      vehicleModel,
      vehiclePlate,
      serviceType,
      technicianName,
      items = [],
      subtotal = 0,
      vatAmount = 0,
      total = 0,
    } = await req.json();

    const prisma = createPrisma();

    console.log('Job status update request:', {
      status,
      jobNumber,
      customerName,
      vehiclePlate,
      itemsCount: items.length,
      total,
    });

    if (status !== 'completed') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invalid status. Only "completed" is supported.' },
        { status: 400 }
      );
    }

    // Execute in a transaction for atomicity
    const result = await prisma.$transaction(async (tx) => {
      // 1. Resolve or create customer
      let customerId: number | null = null;

      if (customerName) {
        // Try to find customer by name (case-insensitive)
        let customer = await tx.customer.findFirst({
          where: {
            name: {
              contains: customerName,
              mode: 'insensitive',
            },
          },
        });

        // If not found, create one with a stable email based on phone or name
        if (!customer) {
          const emailBase = customerPhone
            ? customerPhone.replace(/\D/g, '')
            : customerName.toLowerCase().replace(/\s+/g, '');
          const email = `${emailBase}@autogp.ao`;

          customer = await tx.customer.upsert({
            where: { email },
            update: {},
            create: {
              name: customerName,
              email,
              status: 'Active',
            },
          });
        }

        customerId = customer.id;
      }

      // 2. Upsert the Job by jobNumber
      const now = new Date();
      const today = now.toISOString().split('T')[0];

      const job = await tx.job.upsert({
        where: { jobNumber },
        create: {
          jobNumber,
          customerId: customerId || 0,
          customerName: customerName || 'Unknown',
          vehicleMake: vehicleMake || '',
          vehicleModel: vehicleModel || '',
          vehiclePlate: vehiclePlate || '',
          status: 'completed',
          cardStatus: 'COMPLETED',
          actualCompletionDate: today,
          closedAt: now,
          items,
          subtotal,
          vatAmount,
          total,
          serviceAdvisorName: technicianName,
          startDate: today,
          estimatedCompletionDate: today,
        },
        update: {
          customerId: customerId || undefined,
          customerName: customerName || undefined,
          vehicleMake: vehicleMake || undefined,
          vehicleModel: vehicleModel || undefined,
          vehiclePlate: vehiclePlate || undefined,
          status: 'completed',
          cardStatus: 'COMPLETED',
          actualCompletionDate: today,
          closedAt: now,
          items,
          subtotal,
          vatAmount,
          total,
          serviceAdvisorName: technicianName || undefined,
        },
      });

      // 3. Upsert the Invoice in the same transaction
      let invoice = null;
      const existingInvoice = await tx.invoice.findUnique({
        where: { jobId: job.id },
      });

      if (!existingInvoice) {
        // Generate invoice number
        const currentYear = new Date().getFullYear();
        const invoiceCount = await tx.invoice.count({
          where: {
            issuedAt: {
              gte: new Date(`${currentYear}-01-01`),
              lt: new Date(`${currentYear + 1}-01-01`),
            },
          },
        });
        const invoiceNumber = `INV-${currentYear}-${String(
          invoiceCount + 1
        ).padStart(4, '0')}`;

        // Calculate due date (30 days by default)
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 30);

        invoice = await tx.invoice.create({
          data: {
            invoiceNumber,
            jobId: job.id,
            customerId: customerId || 0,
            customerName: customerName || 'Unknown',
            jobNumber,
            vehicleReg: vehiclePlate || '',
            subtotal,
            taxAmount: vatAmount,
            total,
            issuedAt: new Date(),
            dueDate,
            status: 'PENDING_PAYMENT',
          },
        });
      } else {
        invoice = existingInvoice;
      }

      // 4. Update job to link invoice and mark as INVOICED
      await tx.job.update({
        where: { id: job.id },
        data: {
          invoiceId: invoice.id,
          cardStatus: 'INVOICED',
          paymentStatus: 'unpaid',
        },
      });

      console.log('Job completed successfully:', {
        jobId: job.id,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
      });

      return { job, invoice, isNew: !existingInvoice };
    });

    await prisma.$disconnect();

    console.log('Returning response:', {
      invoiceNumber: result.invoice.invoiceNumber,
      customerName: result.invoice.customerName,
    });

    return NextResponse.json({
      ok: true,
      job: result.job,
      invoice: result.invoice,
      isNew: result.isNew,
      status: 201,
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job status update error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
