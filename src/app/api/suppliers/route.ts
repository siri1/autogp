import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.supplier.findMany({ orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('suppliers load error:', e);
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = ['name', 'contactPerson', 'phone', 'email', 'address', 'rating', 'totalPurchases'] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });
    for (const item of items) {
      const data = pick(item, FIELDS);
      const existing = item.id
        ? await prisma.supplier.findUnique({ where: { id: item.id } })
        : null;
      if (existing) await prisma.supplier.update({ where: { id: existing.id }, data });
      else await prisma.supplier.create({ data });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('suppliers save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
