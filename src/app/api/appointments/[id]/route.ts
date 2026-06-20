import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';

/**
 * PATCH /api/appointments/:id
 * Generic appointment update endpoint
 *
 * WARNING: For status transitions, use specific server actions instead:
 * - confirmarRecepcao() → ORCAMENTACAO
 * - aceitarOrcamento() → ORCAMENTO_ACEITE
 * - criarOrdemServico() → ORDEM_SERVICO
 * - terminarTrabalho() → TRABALHO_CONCLUIDO
 * - emitirFatura() → FATURADO
 * - registarPagamento() → PAGO
 *
 * This endpoint is for non-status updates (e.g., notes, estimated cost).
 * For status changes, use the specific server actions which include proper validation
 * and cache invalidation.
 *
 * Request body:
 * {
 *   status?: AppointmentStatus,
 *   notes?: string,
 *   estimatedCost?: number,
 *   ...other fields to update
 * }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  const prisma = createPrisma();
  const { id } = await params;

  try {
    const appointmentId = parseInt(id, 10);
    if (isNaN(appointmentId)) {
      return NextResponse.json(
        { error: 'Invalid appointment ID' },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: body,
    });

    // Invalidate all related cache paths
    revalidatePath('/marcacoes');
    revalidatePath('/recepcao');
    revalidatePath('/orcamentacao');
    revalidatePath('/in-service');
    revalidatePath('/faturacao');

    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      appointment: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[API] Appointment update error:', errorMsg);
    return NextResponse.json(
      { error: errorMsg || 'Internal server error' },
      { status: 500 }
    );
  }
}
