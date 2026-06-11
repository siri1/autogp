import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

/**
 * GET /api/users/advisors
 * Returns all active service advisors (users with SERVICE_ADVISOR role)
 */
export async function GET() {
  if (!process.env.DATABASE_URL) {
    // Return sample advisors for demo mode
    return NextResponse.json([
      { id: 1, name: 'Carlos Ferreira', employeeNumber: 'ADV-001' },
      { id: 2, name: 'Maria Costa', employeeNumber: 'ADV-002' },
      { id: 3, name: 'Paulo Moreira', employeeNumber: 'ADV-003' },
      { id: 4, name: 'Rita Alves', employeeNumber: 'ADV-004' },
    ]);
  }

  try {
    const prisma = createPrisma();

    const advisors = await prisma.user.findMany({
      where: {
        role: 'SERVICE_ADVISOR',
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        employeeNumber: true,
        email: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    await prisma.$disconnect();

    return NextResponse.json(advisors);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Advisors fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
