import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const plate = searchParams.get('plate');

  if (!plate) {
    return NextResponse.json({ error: 'Plate required' }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ found: false, currentMileage: null });
  }

  try {
    const prisma = createPrisma();
    const vehicle = await prisma.vehicle.findUnique({ where: { plate } });
    await prisma.$disconnect();

    if (vehicle) {
      return NextResponse.json({
        found: true,
        currentMileage: vehicle.currentMileage,
        vehicle,
      });
    }
    return NextResponse.json({ found: false, currentMileage: null });
  } catch {
    return NextResponse.json({ found: false, currentMileage: null });
  }
}

export async function POST(req: Request) {
  const { plate, make, model, year, mileage, ownerId, ownerName, ownerPhone, ownerEmail } = await req.json();

  if (!plate || mileage === undefined) {
    return NextResponse.json({ error: 'Plate and mileage required' }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const prisma = createPrisma();

    const vehicle = await prisma.vehicle.upsert({
      where: { plate },
      update: { currentMileage: mileage },
      create: {
        plate,
        make: make || '',
        model: model || '',
        year: year || new Date().getFullYear(),
        color: '',
        engineType: '',
        transmission: '',
        vin: '',
        currentMileage: mileage,
        ownerId: ownerId || 0,
        ownerName: ownerName || '',
        ownerPhone: ownerPhone || '',
        ownerEmail: ownerEmail || '',
        firstRegistered: new Date().toISOString().split('T')[0],
      },
    });

    await prisma.$disconnect();
    return NextResponse.json({ ok: true, vehicle });
  } catch (e) {
    console.error('Vehicle check-in error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
