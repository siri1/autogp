import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';
import { AppointmentStatus, ValidTransitions } from '@/lib/constants/appointmentStatus';

interface CancellationRequest {
  reason?: string;
  cancelledBy?: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { id } = await params;
    const appointmentId = parseInt(id, 10);

    if (!appointmentId || isNaN(appointmentId)) {
      return NextResponse.json(
        { error: 'Invalid appointment ID' },
        { status: 400 }
      );
    }

    const body: CancellationRequest = await req.json();
    const cancellationReason = body.reason || 'Appointment cancelled';
    const cancelledBy = body.cancelledBy || 'System';

    const prisma = createPrisma();

    // Fetch appointment with all linked records
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        jobCard: {
          include: { invoice: true }
        },
        quotation: true
      }
    });

    if (!appointment) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Appointment not found' },
        { status: 404 }
      );
    }

    // Check if status can be cancelled
    const currentStatus = appointment.status as keyof typeof AppointmentStatus;
    const allowedTransitions = ValidTransitions[currentStatus as keyof typeof ValidTransitions] || [];

    if (!allowedTransitions.includes(AppointmentStatus.CANCELADO)) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Cannot cancel appointment in ${appointment.status} status. Only appointments in active states can be cancelled.`,
          currentStatus: appointment.status,
          allowedTransitions
        },
        { status: 400 }
      );
    }

    // Atomic transaction: cancel appointment + cascade cleanup
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update appointment status to CANCELADO
      const updatedAppointment = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status: AppointmentStatus.CANCELADO,
          completedAt: new Date()
        }
      });

      let cleanupSummary = {
        appointmentCancelled: true,
        quotationCancelled: false,
        jobCancelled: false,
        invoiceCancelled: false
      };

      // 2. Cancel linked quotation if exists
      if (appointment.quotation) {
        await tx.quotation.update({
          where: { id: appointment.quotation.id },
          data: { status: 'cancelled' }
        });
        cleanupSummary.quotationCancelled = true;
      }

      // 3. Handle linked job card (cancel or mark as abandoned)
      if (appointment.jobCard) {
        const job = appointment.jobCard;

        // Cancel invoice if exists
        if (job.invoice) {
          await tx.invoice.update({
            where: { id: job.invoice.id },
            data: { status: 'CANCELLED' }
          });
          cleanupSummary.invoiceCancelled = true;

          // If invoice was posted to account, reverse customer balance
          if (job.invoice.status === 'POSTED_TO_ACCOUNT') {
            await tx.customer.update({
              where: { id: job.customerId },
              data: {
                currentBalance: {
                  decrement: Number(job.invoice.total)
                }
              }
            });
          }

          // Mark aged debt as cancelled
          const agedDebt = await tx.agedDebt.findUnique({
            where: { invoiceId: job.invoice.id }
          });
          if (agedDebt) {
            await tx.agedDebt.update({
              where: { id: agedDebt.id },
              data: { status: 'SETTLED' } // Mark as settled (not outstanding)
            });
          }
        }

        // Cancel job card
        await tx.job.update({
          where: { id: job.id },
          data: {
            cardStatus: 'INVOICED', // Terminal state: job marked as cancelled/closed
            status: 'cancelled',
            notes: `${job.notes || ''}\n\n[CANCELLED by ${cancelledBy}]: ${cancellationReason}`
          }
        });
        cleanupSummary.jobCancelled = true;
      }

      return { updatedAppointment, cleanupSummary };
    });

    await prisma.$disconnect();

    // Revalidate affected views
    revalidatePath('/marcacoes');
    revalidatePath('/orcamentacao');
    revalidatePath('/in-service');
    revalidatePath('/faturacao');

    return NextResponse.json(
      {
        ok: true,
        message: `Appointment ${appointment.appointmentNumber} cancelled successfully`,
        appointmentStatus: 'CANCELADO',
        cleanupSummary: result.cleanupSummary,
        reason: cancellationReason,
        cancelledAt: new Date().toISOString()
      },
      { status: 200 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Appointment cancellation error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
