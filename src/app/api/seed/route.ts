import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { NextResponse }  from 'next/server'

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
  return new PrismaClient({ adapter })
}

const customers = [
  { name: 'João Silva',      email: 'joao.silva@email.ao',    status: 'Active',   revenue: 2450, orders: 12 },
  { name: 'Maria Santos',    email: 'maria.santos@email.ao',  status: 'Active',   revenue: 3890, orders: 18 },
  { name: 'Carlos Mendes',   email: 'carlos.mendes@email.ao', status: 'Pending',  revenue: 1230, orders: 5  },
  { name: 'Ana Rodrigues',   email: 'ana.rodrigues@email.ao', status: 'Active',   revenue: 5670, orders: 24 },
  { name: 'Pedro Ferreira',  email: 'pedro@email.ao',         status: 'Active',   revenue: 2000, orders: 8  },
  { name: 'Beatriz Costa',   email: 'beatriz@email.ao',       status: 'Active',   revenue: 4120, orders: 15 },
  { name: 'António Lopes',   email: 'antonio@email.ao',       status: 'Active',   revenue: 3450, orders: 14 },
  { name: 'Sofia Gonçalves', email: 'sofia@email.ao',         status: 'Pending',  revenue: 2100, orders: 8  },
]

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL not configured' }, { status: 500 })
  }
  try {
    const prisma = createPrisma()
    for (const customer of customers) {
      await prisma.customer.upsert({
        where:  { email: customer.email },
        update: customer,
        create: customer,
      })
    }

    // Seed sample jobs matching SAMPLE_COMPLETED_JOBS
    const completedJobs = [
      {
        jobNumber: 'JOB-2026-0001',
        customerId: 1,
        customerName: 'John Smith',
        vehicleMake: 'Toyota',
        vehicleModel: 'Hilux',
        vehiclePlate: 'LD-12-34-AB',
        subtotal: 1721.68,
        vatAmount: 235.13,
        total: 1956.81,
      },
      {
        jobNumber: 'JOB-2026-0002',
        customerId: 2,
        customerName: 'Maria Costa',
        vehicleMake: 'Honda',
        vehicleModel: 'Accord',
        vehiclePlate: 'LD-56-78-CD',
        subtotal: 1887.37,
        vatAmount: 263.13,
        total: 2150.50,
      },
      {
        jobNumber: 'JOB-2026-0003',
        customerId: 3,
        customerName: 'Carlos Silva',
        vehicleMake: 'BMW',
        vehicleModel: 'X5',
        vehiclePlate: 'LD-90-12-EF',
        subtotal: 1623.29,
        vatAmount: 226.96,
        total: 1850.25,
      },
      {
        jobNumber: 'JOB-2026-0004',
        customerId: 4,
        customerName: 'ACME Logistics',
        vehicleMake: 'Mercedes',
        vehicleModel: 'C-Class',
        vehiclePlate: 'LD-34-56-GH',
        subtotal: 2806.19,
        vatAmount: 394.56,
        total: 3200.75,
      },
      {
        jobNumber: 'INS-202605-0013',
        customerId: 5,
        customerName: 'Carlos Mendes',
        vehicleMake: 'Toyota',
        vehicleModel: 'FJ Cruiser',
        vehiclePlate: 'LD-FJ-78',
        subtotal: 40000,
        vatAmount: 5600,
        total: 45600,
      },
      {
        jobNumber: 'INS-202605-0014',
        customerId: 6,
        customerName: 'Pedro Ferreira',
        vehicleMake: 'Toyota',
        vehicleModel: 'Land Cruiser',
        vehiclePlate: 'LD-LC-99',
        subtotal: 28000,
        vatAmount: 3920,
        total: 31920,
      },
    ]

    for (const jobData of completedJobs) {
      await prisma.job.upsert({
        where: { jobNumber: jobData.jobNumber },
        update: {
          status: 'completed',
          cardStatus: 'COMPLETED',
        },
        create: {
          ...jobData,
          status: 'completed',
          cardStatus: 'COMPLETED',
          startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          estimatedCompletionDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          actualCompletionDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          items: [],
        },
      })
    }

    await prisma.$disconnect()
    return NextResponse.json({ message: 'Seeding done!' })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Seed failed' }, { status: 500 })
  }
}
