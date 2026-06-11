import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { generateInvoicePDF } from '@/lib/invoice-pdf';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
  }

  try {
    const { id } = await params;
    const prisma = createPrisma();

    const invoice = await prisma.invoice.findUnique({
      where: { id: parseInt(id) },
      include: { job: true }
    });

    await prisma.$disconnect();

    if (!invoice) {
      return NextResponse.json(
        { error: 'Invoice not found' },
        { status: 404 }
      );
    }

    // Parse items from job
    const items = invoice.job?.items
      ? Array.isArray(invoice.job.items)
        ? invoice.job.items
        : JSON.parse(String(invoice.job.items))
      : [];

    // Generate PDF
    const pdfDataUrl = generateInvoicePDF({
      invoiceNumber: invoice.invoiceNumber,
      jobNumber: invoice.jobNumber,
      customerName: invoice.customerName,
      vehiclePlate: invoice.vehicleReg,
      vehicleMake: invoice.job?.vehicleMake || '',
      vehicleModel: invoice.job?.vehicleModel || '',
      issuedAt: invoice.issuedAt,
      dueDate: invoice.dueDate,
      subtotal: Number(invoice.subtotal),
      taxAmount: Number(invoice.taxAmount),
      total: Number(invoice.total),
      items,
      paymentMethod: invoice.paymentMethod || undefined,
      paymentDate: invoice.paymentDate || undefined,
      paymentNotes: invoice.paymentNotes || undefined,
    });

    // Return data URL as JSON or redirect for download
    const download = new URL(req.url).searchParams.get('download') === 'true';

    if (download) {
      // Return as downloadable PDF
      return new NextResponse(
        Buffer.from(pdfDataUrl.replace(/^data:application\/pdf;base64,/, ''), 'base64'),
        {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`,
          },
        }
      );
    } else {
      // Return data URL for viewing in iframe or new window
      return NextResponse.json({ pdfUrl: pdfDataUrl });
    }
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Invoice PDF error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
