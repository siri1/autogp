import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

/**
 * GET /api/users/technicians
 * Returns all active technicians (users with TECHNICIAN role)
 */
export async function GET() {
  if (!process.env.DATABASE_URL) {
    // Return sample technicians for demo mode
    return NextResponse.json([
      { id: 1, name: 'Mike Rodriguez', employeeNumber: 'TECH-001' },
      { id: 2, name: 'Sarah Chen', employeeNumber: 'TECH-002' },
      { id: 3, name: 'João Oliveira', employeeNumber: 'TECH-003' },
      { id: 4, name: 'Anna Silva', employeeNumber: 'TECH-004' },
      { id: 5, name: 'David Santos', employeeNumber: 'TECH-005' },
    ]);
  }

  try {
    const prisma = createPrisma();

    const technicians = await prisma.user.findMany({
      where: {
        role: 'TECHNICIAN',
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

    return NextResponse.json(technicians);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Technicians fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
