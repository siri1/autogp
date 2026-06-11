import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

/**
 * GET /api/users
 * Returns all users, optionally filtered by role
 * Query params: role=TECHNICIAN|SERVICE_ADVISOR|etc, isActive=true|false
 */
export async function GET(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json([
      { id: 1, name: 'Mike Rodriguez', email: 'mike@workshop.ao', role: 'TECHNICIAN', isActive: true },
      { id: 2, name: 'Carlos Ferreira', email: 'carlos@workshop.ao', role: 'SERVICE_ADVISOR', isActive: true },
    ]);
  }

  try {
    const { searchParams } = new URL(req.url);
    const role = searchParams.get('role');
    const isActive = searchParams.get('isActive');

    const prisma = createPrisma();

    const where: any = {};
    if (role) where.role = role.toUpperCase();
    if (isActive !== null) where.isActive = isActive === 'true';

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        employeeNumber: true,
        phone: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    await prisma.$disconnect();
    return NextResponse.json(users);
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Users fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

/**
 * POST /api/users
 * Create a new user
 */
export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const {
      name,
      email,
      password,
      role,
      employeeNumber,
      phone,
    } = await req.json();

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: name, email, password, role' },
        { status: 400 }
      );
    }

    const prisma = createPrisma();

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password, // In production, this should be hashed
        role: role.toUpperCase(),
        employeeNumber,
        phone,
      },
    });

    await prisma.$disconnect();

    return NextResponse.json(user, { status: 201 });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('User creation error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
