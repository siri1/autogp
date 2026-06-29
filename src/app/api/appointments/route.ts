import { NextRequest, NextResponse } from 'next/server';
import { SAMPLE_APPOINTMENTS } from '@/components/AppointmentBooking';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * GET /api/appointments
 * Fetch appointments with optional filtering
 *
 * Query params:
 * - status: filter by status (PENDING, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED, NO_SHOW)
 * - technicianId: filter by assigned technician
 * - customerId: filter by customer
 * - date: filter by date (YYYY-MM-DD)
 */
export async function GET(request: NextRequest) {
  const prisma = createPrisma();

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const technicianIdStr = searchParams.get('technicianId');
    const customerIdStr = searchParams.get('customerId');
    const dateStr = searchParams.get('date');

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (technicianIdStr) {
      where.assignedTechnicianId = parseInt(technicianIdStr, 10);
    }

    if (customerIdStr) {
      where.customerId = parseInt(customerIdStr, 10);
    }

    if (dateStr) {
      // Parse date (YYYY-MM-DD format) and fetch appointments for that day
      const [year, month, day] = dateStr.split('-').map(Number);
      if (year && month && day) {
        const targetDate = new Date(year, month - 1, day);
        const nextDay = new Date(targetDate);
        nextDay.setDate(nextDay.getDate() + 1);

        where.date = {
          gte: targetDate,
          lt: nextDay,
        };
      }
    }

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: { date: 'asc' },
      include: {
        assignedTechnician: true,
        serviceAdvisor: true,
        jobCard: true,
        quotation: true,
      },
    });

    await prisma.$disconnect();
    return NextResponse.json(appointments);
  } catch (error) {
    await prisma.$disconnect();
    console.error('Appointments GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/appointments
 * Create or update appointments (upsert pattern)
 *
 * Request body: Array of appointment objects
 */
export async function POST(request: NextRequest) {
  const prisma = createPrisma();

  try {
    const items = await request.json();

    // Validate is array
    if (!Array.isArray(items)) {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Request body must be an array of appointments' },
        { status: 400 }
      );
    }

    console.log(`Appointments POST: syncing ${items.length} appointments`);

    // Validate required fields
    const invalid = items.filter(
      (a: any) =>
        !a.appointmentNumber ||
        !a.date ||
        !a.time ||
        !a.customerId ||
        !a.customerName
    );
    if (invalid.length > 0) {
      await prisma.$disconnect();
      console.warn(
        `Appointments POST: ${invalid.length} appointments missing required fields`
      );
      return NextResponse.json(
        {
          error: `${invalid.length} appointments missing required fields: appointmentNumber, date, time, customerId, customerName`,
          invalidCount: invalid.length,
        },
        { status: 400 }
      );
    }

    // Validate enum fields
    const validStatuses = [
      'MARCACAO',
      'RECEPCAO_CONFIRMADA',
      'ORCAMENTACAO',
      'ORCAMENTO_ACEITE',
      'ORDEM_SERVICO',
      'TRABALHO_CONCLUIDO',
      'FATURADO',
      'PAGO',
      'CANCELADO',
    ];
    const validServiceTypes = [
      'GENERAL_SERVICE',
      'REPAIR',
      'WARRANTY',
      'BODY_WORK',
      'ELECTRICAL',
      'TYRES',
      'INSPECTION',
      'OTHER',
    ];

    const enumErrors = items.filter((a: any) => {
      if (a.status && !validStatuses.includes(a.status)) return true;
      if (a.serviceType && !validServiceTypes.includes(a.serviceType)) return true;
      return false;
    });

    if (enumErrors.length > 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Invalid enum values. Valid statuses: ${validStatuses.join(', ')}. Valid service types: ${validServiceTypes.join(', ')}`,
          invalidCount: enumErrors.length,
        },
        { status: 400 }
      );
    }

    // Deduplicate by appointmentNumber
    const uniqueItems: any[] = Array.from(
      new Map(items.map((a: any) => [a.appointmentNumber, a])).values()
    );

    // Check for double-booking (same vehicle, same day, overlapping times)
    const errors: string[] = [];

    for (const apt of uniqueItems) {
      // Convert date string to DateTime if needed
      const appointmentDate = apt.date instanceof Date ? apt.date : new Date(apt.date);

      // Check for double-booking
      const existing = await prisma.appointment.findFirst({
        where: {
          vehiclePlate: apt.vehiclePlate,
          date: {
            gte: new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate()),
            lt: new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate() + 1),
          },
          appointmentNumber: { not: apt.appointmentNumber },
          status: { in: ['MARCACAO', 'RECEPCAO_CONFIRMADA', 'ORCAMENTACAO', 'ORCAMENTO_ACEITE', 'ORDEM_SERVICO', 'TRABALHO_CONCLUIDO'] }, // Don't check completed/cancelled
        },
      });

      if (existing) {
        errors.push(
          `Appointment ${apt.appointmentNumber}: Vehicle ${apt.vehiclePlate} already has appointment ${existing.appointmentNumber} on this date`
        );
      }
    }

    if (errors.length > 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: 'Double-booking detected',
          errors,
          errorCount: errors.length,
        },
        { status: 409 }
      );
    }

    // Upsert appointments
    let created = 0,
      updated = 0;

    for (const apt of uniqueItems) {
      // Ensure date is a DateTime - handle both Date objects and ISO strings
      if (!(apt.date instanceof Date)) {
        // Parse date string: handle both "YYYY-MM-DD" and ISO formats
        const dateStr = String(apt.date);
        // If it's just YYYY-MM-DD format, add time component
        if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/) && !dateStr.includes('T')) {
          apt.date = new Date(dateStr + 'T00:00:00Z');
        } else {
          apt.date = new Date(dateStr);
        }
      }

      // Default enum values if not provided
      if (!apt.status) apt.status = 'MARCACAO';
      if (!apt.serviceType) apt.serviceType = 'GENERAL_SERVICE';
      if (!apt.duration) apt.duration = 60;

      const existing = await prisma.appointment.findFirst({
        where: { appointmentNumber: apt.appointmentNumber },
      });

      if (existing) {
        await prisma.appointment.update({
          where: { id: existing.id },
          data: apt,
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
      message: `Created ${created}, updated ${updated}`,
    });
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('Appointment POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
