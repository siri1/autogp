import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { id } = await params;
    const quotationId = parseInt(id, 10);

    if (!quotationId || isNaN(quotationId)) {
      return NextResponse.json(
        { error: 'Invalid quotation ID' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const prisma = createPrisma();

    // 1. Fetch quotation from database (with appointment relation)
    const quotation = await prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { appointment: true }
    });

    if (!quotation) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Quotation not found' },
        { status: 404 }
      );
    }

    // 2. Validate quotation is in appropriate state
    if (quotation.status !== 'draft' && quotation.status !== 'sent') {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Cannot approve quotation with status "${quotation.status}". Only draft or sent quotations can be approved.`
        },
        { status: 400 }
      );
    }

    // 3. Update quotation status to 'approved'
    // NOTE: Job creation is now MANUAL ONLY via "Criar Ordem de Serviço" button
    // Do not create jobs automatically on approval
    const updatedQuotation = await prisma.quotation.update({
      where: { id: quotationId },
      data: { status: 'approved' }
    });

    // 4. Update associated appointment status to ORCAMENTO_ACEITE if exists
    if (quotation.appointment) {
      await prisma.appointment.update({
        where: { id: quotation.appointment.id },
        data: { status: 'ORCAMENTO_ACEITE' }
      });
    }

    await prisma.$disconnect();

    // Return success - quotation approved, appointment status updated
    // User must now manually click "Criar Ordem de Serviço" to create the job
    return NextResponse.json(
      {
        ok: true,
        quotationStatus: 'approved',
        message: 'Quotation approved. Customer can now accept to proceed to job creation.',
        appointmentStatus: 'ORCAMENTO_ACEITE'
      },
      { status: 200 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Quotation approve error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
