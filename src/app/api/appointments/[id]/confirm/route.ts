import { NextRequest, NextResponse } from 'next/server';

/**
 * PATCH /api/appointments/:id/confirm
 *
 * DEPRECATED: Use /api/appointments/:id/reception instead
 *
 * New workflow:
 * MARCACAO → [confirmarRecepcao() via /reception] → ORCAMENTACAO
 *
 * The old PENDING/CONFIRMED statuses are no longer used.
 * Instead, vehicles proceed through the Portuguese workflow.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return NextResponse.json(
    {
      success: false,
      message: 'This endpoint is deprecated. Use POST /api/appointments/:id/reception with confirmarRecepcao() server action instead.',
      newFlow: 'MARCACAO → confirmarRecepcao() → ORCAMENTACAO',
    },
    { status: 410 } // 410 Gone
  );
}
