import { NextRequest, NextResponse } from 'next/server';
import { clockOut } from '@/lib/clocking/actions';

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = await request.json();
    const { mechanicId, notes } = body;

    // Validate required field
    if (!mechanicId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required field: mechanicId'
        },
        { status: 400 }
      );
    }

    // Call server action
    const result = await clockOut(mechanicId, notes);

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Clock-out error:', errorMsg);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
