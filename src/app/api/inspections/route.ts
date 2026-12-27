import { NextResponse } from 'next/server';
import { SAMPLE_INSPECTIONS } from '@/lib/vehicle-inspection';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_INSPECTIONS);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.vehicleInspection.findMany({ orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('Inspections load error:', e);
    return NextResponse.json({ error: 'Failed to load inspections' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = [
  'date', 'time', 'customerName', 'customerPhone', 'vehiclePlate', 'vehicleMake', 'vehicleModel', 'vehicleYear',
  'mileage', 'fuelLevel', 'damageMarkers', 'generalNotes', 'technicianName', 'serviceAdvisorName',
  'serviceAdvisorSignature', 'customerSignature', 'status', 'createdDate', 'walkaroundPdfUrl',
] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    for (const item of items) {
      if (!item.inspectionNumber) continue;
      const data = pick(item, FIELDS);
      data.date ||= new Date().toISOString().split('T')[0];
      data.time ||= '00:00';
      data.vehiclePlate ??= '';
      data.createdDate ||= data.date;
      const customer = item.customerId
        ? await prisma.customer.findUnique({ where: { id: Number(item.customerId) } })
        : null;
      data.customerId = customer?.id ?? null;
      await prisma.vehicleInspection.upsert({
        where: { inspectionNumber: item.inspectionNumber },
        create: { inspectionNumber: item.inspectionNumber, ...data },
        update: data,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Inspections save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
