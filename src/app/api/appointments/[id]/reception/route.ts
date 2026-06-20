import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { confirmarRecepcao } from '@/lib/actions/appointmentActions';

/**
 * PATCH /api/appointments/:id/reception
 *
 * Delegates to confirmarRecepcao() server action which:
 * 1. Validates appointment status is MARCACAO
 * 2. Saves reception data (damage markers, fuel, mileage)
 * 3. Atomically transitions: MARCACAO → RECEPCAO_CONFIRMADA → ORCAMENTACAO
 * 4. Invalidates cache for affected module queues
 *
 * Request body:
 * {
 *   damageMarkers: Array<{ zone, defectType, severity, notes? }>,
 *   fuelLevelOnArrival: 'E' | '1/4' | '1/2' | '3/4' | 'F',
 *   kilometragemEntrada: number
 * }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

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

    // Validate required fields
    if (
      !body.damageMarkers ||
      !body.fuelLevelOnArrival ||
      body.kilometragemEntrada === undefined
    ) {
      return NextResponse.json(
        {
          error: 'Missing required fields: damageMarkers, fuelLevelOnArrival, kilometragemEntrada',
        },
        { status: 400 }
      );
    }

    // Call server action to handle the atomic reception confirmation
    const result = await confirmarRecepcao(appointmentId, {
      damageMarkers: body.damageMarkers,
      fuelLevelOnArrival: body.fuelLevelOnArrival,
      kilometragemEntrada: body.kilometragemEntrada,
    });

    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[API] Reception error:', errorMsg);
    return NextResponse.json(
      { success: false, message: errorMsg || 'Internal server error' },
      { status: 500 }
    );
  }
}
