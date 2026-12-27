import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { listResponse, errorResponse } from '@/lib/response';
import { mirrorCustomer } from '@/lib/persist';
import { getPaginationParams } from '@/lib/pagination';

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * Create an appointment under the next free APT-<year>-NNN number.
 * The number is chosen here, not by the browser, so a new booking can never
 * overwrite an existing one. Retries if a concurrent request takes it first.
 */
async function createWithNextNumber(
  prisma: ReturnType<typeof createPrisma>,
  data: any
): Promise<string> {
  const prefix = `APT-${new Date().getFullYear()}-`;

  for (let attempt = 1; ; attempt++) {
    const rows = await prisma.appointment.findMany({
      where: { appointmentNumber: { startsWith: prefix } },
      select: { appointmentNumber: true },
    });
    const highest = rows.reduce(
      (max, row) => Math.max(max, Number(row.appointmentNumber.slice(prefix.length)) || 0),
      0
    );
    const appointmentNumber = `${prefix}${String(highest + 1).padStart(3, '0')}`;

    try {
      await prisma.appointment.create({ data: { ...data, appointmentNumber } });
      return appointmentNumber;
    } catch (error: any) {
      if (error?.code !== 'P2002' || attempt >= 5) throw error;
    }
  }
}

/**
 * GET /api/appointments
 * Fetch appointments with optional filtering and pagination
 *
 * Query params:
 * - status: filter by status
 * - technicianId: filter by assigned technician
 * - customerId: filter by customer
 * - date: filter by date (YYYY-MM-DD)
 * - page: pagination page (default 1)
 * - pageSize: items per page (default 20)
 */
export async function GET(request: NextRequest) {
  const prisma = createPrisma();

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const technicianIdStr = searchParams.get('technicianId');
    const customerIdStr = searchParams.get('customerId');
    const dateStr = searchParams.get('date');

    // Get pagination params
    const { page, pageSize, skip, take } = getPaginationParams(request);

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

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take,
        orderBy: [{ date: 'asc' }, { id: 'asc' }], // stable across pages
        include: {
          assignedTechnician: { select: { id: true, name: true } },
          serviceAdvisor: { select: { id: true, name: true } },
          jobCard: true,
          quotation: true,
        },
      }),
      prisma.appointment.count({ where }),
    ]);

    await prisma.$disconnect();

    return NextResponse.json(
      listResponse(appointments, total, page, pageSize)
    );
  } catch (error) {
    await prisma.$disconnect();
    console.error('Appointments GET error:', error);
    return NextResponse.json(
      errorResponse('Failed to fetch appointments', 'FETCH_ERROR'),
      { status: 500 }
    );
  }
}

/**
 * POST /api/appointments
 * Create or update appointments (upsert pattern)
 *
 * Request body: Array of appointment objects.
 * An item without an appointmentNumber is new: the server assigns its number.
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
        !a.date ||
        !a.time ||
        !a.customerId ||
        !a.customerName ||
        !a.vehiclePlate ||
        !a.description
    );
    if (invalid.length > 0) {
      await prisma.$disconnect();
      console.warn(
        `Appointments POST: ${invalid.length} appointments missing required fields`
      );
      return NextResponse.json(
        {
          error: `${invalid.length} appointments missing required fields: date, time, customerId, customerName, vehiclePlate, description`,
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

    // Validate duration (should be between 30 and 480 minutes)
    const durationErrors = items.filter((a: any) => {
      const duration = a.duration || 60; // default to 60 if not specified
      return duration < 30 || duration > 480;
    });

    if (durationErrors.length > 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `${durationErrors.length} appointments have invalid duration. Duration must be between 30 and 480 minutes (0.5 to 8 hours).`,
          invalidCount: durationErrors.length,
        },
        { status: 400 }
      );
    }

    // Deduplicate existing appointments by number; keep every new one
    const uniqueItems: any[] = [
      ...new Map(
        items.filter((a: any) => a.appointmentNumber).map((a: any) => [a.appointmentNumber, a])
      ).values(),
      ...items.filter((a: any) => !a.appointmentNumber),
    ];

    // Appointments this request cancels no longer occupy their day (rebooking)
    const beingCancelled: string[] = uniqueItems
      .filter((a: any) => a.status === 'CANCELADO' && a.appointmentNumber)
      .map((a: any) => a.appointmentNumber);

    // Check for double-booking (same vehicle, same day, overlapping times)
    const errors: string[] = [];

    for (const apt of uniqueItems) {
      if (apt.status === 'CANCELADO') continue;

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
          appointmentNumber: {
            notIn: apt.appointmentNumber
              ? [...beingCancelled, apt.appointmentNumber]
              : beingCancelled,
          },
          status: { in: ['MARCACAO', 'RECEPCAO_CONFIRMADA', 'ORCAMENTACAO', 'ORCAMENTO_ACEITE', 'ORDEM_SERVICO', 'TRABALHO_CONCLUIDO'] }, // Don't check completed/cancelled
        },
      });

      if (existing) {
        errors.push(
          `Appointment ${apt.appointmentNumber ?? '(new)'}: Vehicle ${apt.vehiclePlate} already has appointment ${existing.appointmentNumber} on this date`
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
    const createdNumbers: string[] = [];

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

      // Filter to only include Prisma schema fields
      // Be strict: only include fields that are required or have valid values
      const prismaData: any = {
        date: apt.date,
        time: apt.time,
        duration: apt.duration,
        customerId: apt.customerId,
        customerName: apt.customerName,
        customerPhone: apt.customerPhone || '',
        vehicleMake: apt.vehicleMake || '',
        vehicleModel: apt.vehicleModel || '',
        vehiclePlate: apt.vehiclePlate,
        serviceType: apt.serviceType,
        status: apt.status,
        description: apt.description,
        createdDate: apt.createdDate,
      };

      // Optional fields - only add if they exist and have valid values
      if (apt.customerEmail) prismaData.customerEmail = apt.customerEmail;
      if (apt.vehicleId && parseInt(apt.vehicleId) > 0) prismaData.vehicleId = parseInt(apt.vehicleId);
      if (apt.assignedTechnicianId && parseInt(apt.assignedTechnicianId) > 0) prismaData.assignedTechnicianId = parseInt(apt.assignedTechnicianId);
      if (apt.serviceAdvisorId && parseInt(apt.serviceAdvisorId) > 0) prismaData.serviceAdvisorId = parseInt(apt.serviceAdvisorId);
      if (apt.bayNumber && parseInt(apt.bayNumber) > 0) prismaData.bayNumber = parseInt(apt.bayNumber);
      if (apt.estimatedCost && parseFloat(apt.estimatedCost) > 0) prismaData.estimatedCost = parseFloat(apt.estimatedCost);
      if (apt.notes && apt.notes.trim()) prismaData.notes = apt.notes;
      if (apt.assignedTechnicianName) prismaData.assignedTechnicianName = apt.assignedTechnicianName;

      // bookings link to Customer; make sure the CRM customer picked exists there
      if (!(await prisma.customer.findUnique({ where: { id: Number(apt.customerId) } }))) {
        const crm = await prisma.cRMCustomer.findUnique({ where: { id: Number(apt.customerId) } });
        if (crm) await mirrorCustomer(prisma, crm);
      }

      if (!apt.appointmentNumber) {
        createdNumbers.push(await createWithNextNumber(prisma, prismaData));
        created++;
        continue;
      }

      prismaData.appointmentNumber = apt.appointmentNumber;
      const existing = await prisma.appointment.findFirst({
        where: { appointmentNumber: apt.appointmentNumber },
      });

      if (existing) {
        await prisma.appointment.update({
          where: { id: existing.id },
          data: prismaData,
        });
        updated++;
      } else {
        await prisma.appointment.create({ data: prismaData });
        created++;
      }
    }

    await prisma.$disconnect();
    return NextResponse.json({
      ok: true,
      created,
      updated,
      createdNumbers,
      message: `Created ${created}, updated ${updated}`,
    });
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('Appointment POST error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
