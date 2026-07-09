import { NextRequest, NextResponse } from 'next/server';
import { clockIn } from '@/lib/clocking/actions';

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = await request.json();
    const { mechanicId, jobId, vehicleId, notes } = body;

    // Validate required fields
    if (!mechanicId || !jobId || !vehicleId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: mechanicId, jobId, vehicleId'
        },
        { status: 400 }
      );
    }

    // Call server action
    const result = await clockIn(mechanicId, jobId, vehicleId, notes);

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Clock-in error:', errorMsg);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
