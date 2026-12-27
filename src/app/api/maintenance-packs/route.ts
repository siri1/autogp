import { NextResponse } from 'next/server';
import { SAMPLE_MAINTENANCE_PACKS } from '@/lib/maintenance-packs';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_MAINTENANCE_PACKS);
  const prisma = createPrisma();
  try {
    const rows = await prisma.maintenancePack.findMany({ orderBy: { id: 'asc' } });
    // the built-in catalogue is offered until the workshop saves its own
    return NextResponse.json(rows.length ? rows : SAMPLE_MAINTENANCE_PACKS);
  } catch (e) {
    console.error('Maintenance packs load error:', e);
    return NextResponse.json({ error: 'Failed to load maintenance packs' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = [
  'name', 'description', 'category', 'labourTasks', 'totalHours', 'totalAmount', 'isActive', 'createdDate',
  'applicableMakes',
] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    for (const item of items) {
      if (!item.packNumber) continue;
      const data = pick(item, FIELDS);
      data.createdDate ||= new Date().toISOString().split('T')[0];
      data.description ??= '';
      data.category ??= '';
      await prisma.maintenancePack.upsert({
        where: { packNumber: item.packNumber },
        create: { packNumber: item.packNumber, name: item.packNumber, ...data },
        update: data,
      });
    }
    // packs can be deleted on screen; an empty list is treated as a failed load, not "delete all"
    const keep = items.map((i: any) => i.packNumber).filter(Boolean);
    if (keep.length) await prisma.maintenancePack.deleteMany({ where: { packNumber: { notIn: keep } } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Maintenance packs save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
