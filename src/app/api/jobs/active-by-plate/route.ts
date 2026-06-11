import { NextRequest, NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const plate = searchParams.get('plate');

  if (!plate) {
    return NextResponse.json(
      { error: 'Plate parameter is required' },
      { status: 400 }
    );
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ active: false });
  }

  try {
    const prisma = createPrisma();

    const activeJob = await prisma.job.findFirst({
      where: {
        vehiclePlate: { equals: plate, mode: 'insensitive' },
        cardStatus: { notIn: ['INVOICED', 'PAID'] }
      },
      select: {
        id: true,
        jobNumber: true,
        cardStatus: true,
        customerName: true
      }
    });

    await prisma.$disconnect();

    if (activeJob) {
      return NextResponse.json({
        active: true,
        job: activeJob
      });
    }

    return NextResponse.json({ active: false });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Active job check error:', errorMsg);
    return NextResponse.json(
      { error: errorMsg },
      { status: 500 }
    );
  }
}
