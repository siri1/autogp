import { NextResponse } from 'next/server';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return NextResponse.json(
    { error: 'Use /api/invoices/[id]/pay for cash payments or /api/invoices/[id]/post for credit posting' },
    { status: 405 }
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return NextResponse.json(
    { error: 'Use /api/invoices/[id]/pay for cash payments or /api/invoices/[id]/post for credit posting' },
    { status: 405 }
  );
}
