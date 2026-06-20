import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { terminarTrabalho, emitirFatura, registarPagamento } from '@/lib/actions/appointmentActions';

/**
 * PATCH /api/appointments/:id/status
 *
 * DEPRECATED: Use specific server actions instead
 * - confirmarRecepcao → ORCAMENTACAO
 * - aceitarOrcamento → ORCAMENTO_ACEITE
 * - criarOrdemServico → ORDEM_SERVICO
 * - terminarTrabalho → TRABALHO_CONCLUIDO
 * - emitirFatura → FATURADO
 * - registarPagamento → PAGO
 *
 * This route now delegates to appropriate server actions.
 * Query params:
 * - targetStatus: TRABALHO_CONCLUIDO (complete work) | FATURADO (issue invoice) | PAGO (register payment)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const appointmentId = parseInt(id, 10);
    if (isNaN(appointmentId)) {
      return NextResponse.json(
        { success: false, message: 'Invalid appointment ID' },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const targetStatus = searchParams.get('targetStatus') as string | null;

    if (!targetStatus) {
      return NextResponse.json(
        { success: false, message: 'targetStatus query parameter is required' },
        { status: 400 }
      );
    }

    let result;

    if (targetStatus === 'TRABALHO_CONCLUIDO') {
      result = await terminarTrabalho(appointmentId);
    } else if (targetStatus === 'FATURADO') {
      result = await emitirFatura(appointmentId);
    } else if (targetStatus === 'PAGO') {
      const body = await request.json();
      result = await registarPagamento(
        appointmentId,
        body.amount || 0,
        body.method || 'unknown',
        body.reference
      );
    } else {
      return NextResponse.json(
        { success: false, message: `Unsupported status transition. Use specific server actions instead.` },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[API] Appointment status update error:', errorMsg);
    return NextResponse.json(
      { success: false, message: errorMsg || 'Internal server error' },
      { status: 500 }
    );
  }
}
