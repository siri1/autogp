import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();
    const vehicles = await prisma.vehicle.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(vehicles);
  } catch {
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const vehicles = await req.json();
    const prisma = createPrisma();

    // Validate and transform vehicles to ensure required fields exist
    const validVehicles = vehicles.map((v: any) => ({
      plate: v.plate || '',
      vin: v.vin || '',
      make: v.make || '',
      model: v.model || '',
      year: v.year || new Date().getFullYear(),
      color: v.color || '',
      engineType: v.engineType || '',
      transmission: v.transmission || '',
      currentMileage: v.currentMileage || 0,
      ownerId: v.ownerId || 0,
      ownerName: v.ownerName || '',
      ownerPhone: v.ownerPhone || '',
      ownerEmail: v.ownerEmail || '',
      firstRegistered: v.firstRegistered || new Date().toISOString().split('T')[0],
      notes: v.notes || null,
    }));

    // Deduplicate by plate (keep last occurrence)
    const uniqueVehicles: any[] = Array.from(
      new Map(validVehicles.map((v: any) => [v.plate, v])).values()
    ).filter((v: any) => v.plate); // Filter out empty plates

    await prisma.$transaction([
      prisma.vehicle.deleteMany(),
      prisma.vehicle.createMany({ data: uniqueVehicles as any }),
    ]);
    await prisma.$disconnect();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Vehicle save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
