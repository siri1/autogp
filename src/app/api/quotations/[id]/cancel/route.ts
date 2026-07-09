import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';
import { AppointmentStatus } from '@/lib/constants/appointmentStatus';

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
    const cancellationReason = body.reason || 'Customer declined quotation';
    const prisma = createPrisma();

    // 1. Fetch quotation with appointment relationship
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

    // 2. Validate quotation is cancellable (not already merged/cancelled)
    if (quotation.status === 'merged' || quotation.status === 'cancelled') {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Cannot cancel quotation with status "${quotation.status}". Only draft, sent, or approved quotations can be cancelled.`
        },
        { status: 400 }
      );
    }

    // 3. Atomically update quotation and revert appointment status
    await prisma.$transaction([
      // Update quotation to cancelled
      prisma.quotation.update({
        where: { id: quotationId },
        data: { status: 'cancelled' }
      }),
      // Revert appointment back to ORCAMENTACAO if linked
      ...(quotation.appointment
        ? [
            prisma.appointment.update({
              where: { id: quotation.appointment.id },
              data: {
                status: AppointmentStatus.ORCAMENTACAO,
                quotationApproved: false
              }
            })
          ]
        : [])
    ]);

    await prisma.$disconnect();

    return NextResponse.json(
      {
        ok: true,
        message: 'Quotation cancelled successfully',
        quotationStatus: 'cancelled',
        ...(quotation.appointment && {
          appointmentStatus: AppointmentStatus.ORCAMENTACAO,
          message: `Quotation cancelled. Appointment reverted to quotation queue.`
        })
      },
      { status: 200 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Quotation cancel error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
