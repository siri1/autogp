import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';
import { AppointmentStatus } from '@/lib/constants/appointmentStatus';

interface WalkInRequest {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  serviceType?: 'GENERAL_SERVICE' | 'REPAIR' | 'WARRANTY' | 'BODY_WORK' | 'ELECTRICAL' | 'TYRES' | 'INSPECTION' | 'OTHER';
  description?: string;
  damageMarkers: Array<{ zone: string; type: string; severity: string; notes?: string }>;
  fuelLevelOnArrival: string;
  kilometragemEntrada: number;
  bayNumber?: number;
}

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body: WalkInRequest = await request.json();

    // Validate required fields
    if (
      !body.customerName ||
      !body.customerPhone ||
      !body.vehicleMake ||
      !body.vehicleModel ||
      !body.vehiclePlate ||
      !body.damageMarkers ||
      !body.fuelLevelOnArrival ||
      body.kilometragemEntrada === undefined
    ) {
      return NextResponse.json(
        {
          error: 'Missing required fields for walk-in appointment',
          required: [
            'customerName',
            'customerPhone',
            'vehicleMake',
            'vehicleModel',
            'vehiclePlate',
            'damageMarkers',
            'fuelLevelOnArrival',
            'kilometragemEntrada'
          ]
        },
        { status: 400 }
      );
    }

    const prisma = createPrisma();

    // Ensure a walk-in customer exists for anonymous customers
    let walkInCustomer = await prisma.customer.findFirst({
      where: { name: 'Walk-in Customer' }
    });

    if (!walkInCustomer) {
      walkInCustomer = await prisma.customer.create({
        data: {
          name: 'Walk-in Customer',
          email: `walkin+${Date.now()}@autogp.ao`,
          status: 'Active',
          revenue: 0,
          orders: 0,
          customerType: 'CASH'
        }
      });
    }

    // Check for existing active appointment for same vehicle today
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existingAppointment = await prisma.appointment.findFirst({
      where: {
        vehiclePlate: { equals: body.vehiclePlate, mode: 'insensitive' },
        date: {
          gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
          lt: new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate())
        },
        status: {
          in: [
            AppointmentStatus.MARCACAO,
            AppointmentStatus.RECEPCAO_CONFIRMADA,
            AppointmentStatus.ORCAMENTACAO,
            AppointmentStatus.ORCAMENTO_ACEITE,
            AppointmentStatus.ORDEM_SERVICO,
            AppointmentStatus.TRABALHO_CONCLUIDO
          ]
        }
      },
      select: { appointmentNumber: true, status: true }
    });

    if (existingAppointment) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `Vehicle ${body.vehiclePlate} already has active appointment ${existingAppointment.appointmentNumber} (${existingAppointment.status})`
        },
        { status: 409 }
      );
    }

    // Create walk-in appointment (skip MARCACAO, enter directly at ORCAMENTACAO)
    // with reception data already captured
    const appointmentNumber = `WI-${Date.now()}`;
    const now = new Date();

    const appointment = await prisma.appointment.create({
      data: {
        appointmentNumber,
        date: now,
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        duration: body.description?.toLowerCase().includes('major') ? 240 : 120,
        customerId: walkInCustomer.id,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail || null,
        vehicleMake: body.vehicleMake,
        vehicleModel: body.vehicleModel,
        vehiclePlate: body.vehiclePlate,
        serviceType: body.serviceType || 'GENERAL_SERVICE',
        description: body.description || 'Walk-in service',
        status: AppointmentStatus.ORCAMENTACAO,
        bayNumber: body.bayNumber || null,
        // Reception data captured upfront
        damageMarkers: body.damageMarkers,
        fuelLevel: body.fuelLevelOnArrival,
        mileageOnArrival: body.kilometragemEntrada,
        receptionCompletedAt: new Date(),
        inspectionCompleted: true,
        // Timestamps
        createdDate: now.toISOString().split('T')[0],
        confirmedAt: now,
        createdAt: now,
        updatedAt: now
      }
    });

    await prisma.$disconnect();

    revalidatePath('/orcamentacao');
    revalidatePath('/marcacoes');

    return NextResponse.json(
      {
        ok: true,
        appointment,
        message: `Walk-in appointment created and ready for quotation. Vehicle ${body.vehiclePlate} is now in quotation queue.`,
        appointmentNumber: appointment.appointmentNumber,
        appointmentStatus: appointment.status,
        nextStep: 'Service advisor to prepare quotation'
      },
      { status: 201 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Walk-in appointment error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
