import { NextRequest, NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json([]);
  }

  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get('active') === 'true';

    const prisma = createPrisma();

    const mechanics = await prisma.user.findMany({
      where: {
        role: 'TECHNICIAN',
        ...(activeOnly && { isActive: true })
      },
      select: {
        id: true,
        name: true,
        employeeNumber: true,
        mechanicProfile: {
          select: {
            specialisations: true,
            photoUrl: true
          }
        }
      },
      orderBy: { name: 'asc' }
    });

    await prisma.$disconnect();

    return NextResponse.json(mechanics);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Error fetching mechanics:', errorMsg);
    return NextResponse.json(
      { error: errorMsg },
      { status: 500 }
    );
  }
}
