import { NextResponse } from 'next/server';
import { SAMPLE_APPOINTMENTS } from '@/components/AppointmentBooking';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();
    const rows = await prisma.appointment.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(rows);
  } catch (e) {
    console.error('Appointments GET error:', e);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const items = await req.json();

    // Validate is array
    if (!Array.isArray(items)) {
      return NextResponse.json(
        { error: 'Request body must be an array of appointments' },
        { status: 400 }
      );
    }

    console.log(`Appointments POST: syncing ${items.length} appointments`);

    // Validate required fields
    const invalid = items.filter((a: any) => !a.appointmentNumber || !a.date || !a.time || !a.customerId || !a.customerName);
    if (invalid.length > 0) {
      console.warn(`Appointments POST: ${invalid.length} appointments missing required fields`);
      return NextResponse.json(
        {
          error: `${invalid.length} appointments missing required fields: appointmentNumber, date, time, customerId, customerName`,
          invalidCount: invalid.length
        },
        { status: 400 }
      );
    }

    const prisma = createPrisma();

    // Deduplicate by appointmentNumber (keep last occurrence) - prevent duplicates
    const uniqueItems: any[] = Array.from(
      new Map(items.map((a: any) => [a.appointmentNumber, a])).values()
    );

    // Check for duplicate appointments (same vehicle, same day, within 2 hours)
    const duplicateCheck = uniqueItems.filter((apt: any) => {
      const existing = items.find((other: any) =>
        other.vehiclePlate === apt.vehiclePlate &&
        other.date === apt.date &&
        other.appointmentNumber !== apt.appointmentNumber &&
        Math.abs(parseInt(other.time.split(':')[0]) - parseInt(apt.time.split(':')[0])) < 2
      );
      return !!existing;
    });

    if (duplicateCheck.length > 0) {
      console.warn(`Appointments POST: ${duplicateCheck.length} potential duplicate appointments detected`);
    }

    // Upsert instead of delete - preserve existing records and add new ones
    let created = 0, updated = 0;

    for (const apt of uniqueItems) {
      const existing = await prisma.appointment.findFirst({
        where: { appointmentNumber: apt.appointmentNumber }
      });

      if (existing) {
        await prisma.appointment.update({
          where: { id: existing.id },
          data: apt
        });
        updated++;
      } else {
        await prisma.appointment.create({ data: apt });
        created++;
      }
    }

    await prisma.$disconnect();
    return NextResponse.json({
      ok: true,
      created,
      updated,
      duplicateWarnings: duplicateCheck.length
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Appointment POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
