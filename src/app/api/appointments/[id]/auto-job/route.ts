import { NextRequest, NextResponse } from 'next/server';
import { criarOrdemServico } from '@/lib/actions/appointmentActions';

/**
 * POST /api/appointments/:id/auto-job
 *
 * Delegates to criarOrdemServico() server action which:
 * 1. Validates appointment status is ORCAMENTO_ACEITE
 * 2. Creates Job card from appointment details
 * 3. Atomically transitions: ORCAMENTO_ACEITE → ORDEM_SERVICO
 * 4. Links appointment to job card
 * 5. Invalidates cache for affected module queues
 *
 * Returns: { success, jobId, message }
 */
export async function POST(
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

    // Call server action to handle job creation and status transition
    const result = await criarOrdemServico(appointmentId);

    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[API] Auto-job creation error:', errorMsg);
    return NextResponse.json(
      { success: false, message: errorMsg || 'Internal server error' },
      { status: 500 }
    );
  }
}
