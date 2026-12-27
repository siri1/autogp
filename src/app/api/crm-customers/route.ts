import { NextResponse } from 'next/server';
import { SAMPLE_CRM_CUSTOMERS } from '@/lib/crm-data';
import createPrisma from '@/lib/db';
import { mirrorCustomer, pick, resetSequence } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_CRM_CUSTOMERS);
  const prisma = createPrisma();
  try {
    let rows = await prisma.cRMCustomer.findMany({ orderBy: { id: 'asc' } });
    if (!rows.length) {
      // first run: build the CRM from customers already on file, keeping ids
      const customers = await prisma.customer.findMany({ orderBy: { id: 'asc' } });
      if (customers.length) {
        await prisma.cRMCustomer.createMany({
          data: customers.map(c => {
            const [firstName, ...rest] = c.name.split(' ');
            return {
              id: c.id, firstName, lastName: rest.join(' '), email: c.email, phone: '',
              customerSince: c.createdAt.toISOString().split('T')[0],
            };
          }),
          skipDuplicates: true,
        });
        await resetSequence(prisma, 'CRMCustomer');
        rows = await prisma.cRMCustomer.findMany({ orderBy: { id: 'asc' } });
      }
    }
    return NextResponse.json(rows);
  } catch (e) {
    console.error('CRM Customer load error:', e);
    return NextResponse.json({ error: 'Failed to load customers' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = [
  'firstName', 'lastName', 'email', 'phone', 'whatsapp', 'address', 'city', 'idNumber', 'company',
  'vatNumber', 'status', 'customerSince', 'lastContact', 'nextFollowUp', 'preferredContact', 'tags', 'notes',
] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    for (const item of items) {
      const id = Number(item.id);
      if (!Number.isInteger(id) || id <= 0 || id > 2147483647) continue;
      const data = pick(item, FIELDS);
      data.firstName ||= 'Unknown';
      data.lastName ??= '';
      data.email ||= `customer-${id}@unknown.invalid`;
      data.phone ??= '';
      data.customerSince ||= new Date().toISOString().split('T')[0];
      const clash = await prisma.cRMCustomer.findFirst({ where: { email: data.email, NOT: { id } } });
      if (clash) data.email = `crm${id}.${data.email}`;

      const saved = await prisma.cRMCustomer.upsert({ where: { id }, create: { id, ...data }, update: data });
      await mirrorCustomer(prisma, saved);
    }
    await resetSequence(prisma, 'CRMCustomer');
    await resetSequence(prisma, 'Customer');
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('CRM Customer save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
