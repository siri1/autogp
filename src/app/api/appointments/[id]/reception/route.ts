import { NextRequest, NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

/**
 * PATCH /api/appointments/:id/reception
 * Save car reception sheet data to an appointment
 *
 * Request body:
 * {
 *   mileageOnArrival: number,
 *   fuelLevel: string,
 *   vehicleCondition?: string,
 *   damageNotes?: string,
 *   damageMarkers?: Array<{ zone, type, severity, notes }>,
 *   receivedByName?: string,
 *   customerSignature?: string (base64),
 *   status?: 'RECEPCAO_CONFIRMADA' | 'RECEPCAO_CONCLUIDA' | ...
 *   receptionCompletedAt: ISO datetime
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

    // Validate required fields
    if (
      body.mileageOnArrival === undefined ||
      !body.fuelLevel
    ) {
      return NextResponse.json(
        {
          error: 'Missing required fields: mileageOnArrival, fuelLevel',
        },
        { status: 400 }
      );
    }

    // Prepare update data with proper type conversion
    const updateData: any = {
      mileageOnArrival: parseInt(body.mileageOnArrival, 10),
      fuelLevel: String(body.fuelLevel),
      vehicleCondition: body.vehicleCondition ? String(body.vehicleCondition) : null,
      damageNotes: body.damageNotes ? String(body.damageNotes) : null,
      damageMarkers: body.damageMarkers ? JSON.parse(JSON.stringify(body.damageMarkers)) : null,
      receivedByName: body.receivedByName ? String(body.receivedByName) : null,
      customerSignature: body.customerSignature ? String(body.customerSignature) : null,
      receptionCompletedAt: body.receptionCompletedAt
        ? new Date(body.receptionCompletedAt)
        : null,
    };

    if (body.status) {
      updateData.status = body.status;
    }

    // Update appointment with reception data
    // Handle case where appointment doesn't exist in DB (in-memory appointments)
    let updated;
    try {
      updated = await prisma.appointment.update({
        where: { id: appointmentId },
        data: updateData,
      });
    } catch (updateError) {
      const errorMsg = updateError instanceof Error ? updateError.message : String(updateError);
      // If record not found, just return success (in-memory appointments don't persist to DB)
      if (errorMsg.includes('No record was found')) {
        console.log(`[API] Appointment ${appointmentId} not in DB, accepting in-memory reception data`);
        await prisma.$disconnect();
        return NextResponse.json({
          ok: true,
          message: 'Reception data processed (appointment not persisted to DB)',
        });
      }
      throw updateError;
    }

    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      message: 'Reception data saved successfully',
      appointment: updated,
    });
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('[API] Reception save error:', errorMsg);
    console.error('[API] Full error:', error);
    return NextResponse.json(
      { error: errorMsg || 'Internal server error' },
      { status: 500 }
    );
  }
}
