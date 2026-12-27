import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.vehicle.findMany({ orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('Vehicle load error:', e);
    return NextResponse.json({ error: 'Failed to load vehicles' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const vehicles = await req.json();
    if (!Array.isArray(vehicles)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    for (const v of vehicles) {
      if (!v.plate) continue;
      const data = {
        vin: v.vin || '',
        make: v.make || '',
        model: v.model || '',
        year: Number(v.year) || new Date().getFullYear(),
        color: v.color || '',
        engineType: v.engineType || '',
        transmission: v.transmission || '',
        currentMileage: Number(v.currentMileage) || 0,
        ownerId: Number(v.ownerId) || 0,
        ownerName: v.ownerName || '',
        ownerPhone: v.ownerPhone || '',
        ownerEmail: v.ownerEmail || '',
        firstRegistered: v.firstRegistered || new Date().toISOString().split('T')[0],
        notes: v.notes || null,
      };
      // the plate is the key: a vehicle keeps its id, so linked records survive
      await prisma.vehicle.upsert({ where: { plate: v.plate }, create: { plate: v.plate, ...data }, update: data });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Vehicle save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
