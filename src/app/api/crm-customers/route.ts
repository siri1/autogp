import { NextResponse } from 'next/server';
import { SAMPLE_CRM_CUSTOMERS } from '@/lib/crm-data';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_CRM_CUSTOMERS);
  try {
    const prisma = createPrisma();
    const rows = await prisma.cRMCustomer.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(rows.length ? rows : SAMPLE_CRM_CUSTOMERS);
  } catch {
    return NextResponse.json(SAMPLE_CRM_CUSTOMERS);
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const items = await req.json();
    const prisma = createPrisma();

    // Validate and transform customers to ensure required fields exist
    // Use index to create unique emails for customers without one
    const validCustomers = items.map((c: any, idx: number) => ({
      firstName: c.firstName || 'Unknown',
      lastName: c.lastName || '',
      email: c.email || `customer-${Date.now()}-${idx}@unknown.com`,
      phone: c.phone || '',
      whatsapp: c.whatsapp || null,
      address: c.address || null,
      city: c.city || null,
      idNumber: c.idNumber || null,
      company: c.company || null,
      vatNumber: c.vatNumber || null,
      status: c.status || 'active',
      customerSince: c.customerSince || new Date().toISOString().split('T')[0],
      lastContact: c.lastContact || null,
      nextFollowUp: c.nextFollowUp || null,
      preferredContact: c.preferredContact || 'phone',
      tags: c.tags || [],
      notes: c.notes || [],
    }));

    await prisma.$transaction([
      prisma.cRMCustomer.deleteMany(),
      prisma.cRMCustomer.createMany({ data: validCustomers }),
    ]);
    await prisma.$disconnect();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('CRM Customer save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
