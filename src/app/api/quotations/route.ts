import { NextResponse } from 'next/server';
import { SAMPLE_QUOTATIONS } from '@/lib/quotation-invoice';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_QUOTATIONS);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.quotation.findMany({ orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('Quotation load error:', e);
    return NextResponse.json({ error: 'Failed to load quotations' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = [
  'date', 'validUntil', 'customerName', 'customerPhone', 'customerEmail', 'vehicleMake', 'vehicleModel',
  'vehiclePlate', 'items', 'subtotal', 'vatRate', 'vatAmount', 'total', 'notes', 'status', 'createdBy',
  'approvedDate',
] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const quotations = await req.json();
    if (!Array.isArray(quotations)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    let created = 0, updated = 0;
    const rejected: string[] = [];
    for (const q of quotations) {
      const customer = await prisma.customer.findUnique({ where: { id: Number(q.customerId) || 0 } });
      if (!q.quotationNumber || !customer) {
        rejected.push(q.quotationNumber ?? '(no number)');
        continue;
      }
      const data = pick(q, FIELDS);
      data.customerId = customer.id;
      data.customerName ||= customer.name;
      data.date ||= new Date().toISOString().split('T')[0];
      data.validUntil ||= data.date;
      data.createdBy ||= 'system';
      if (Number(q.appointmentId) > 0) data.appointmentId = Number(q.appointmentId);

      const existing = await prisma.quotation.findUnique({ where: { quotationNumber: q.quotationNumber } });
      const saved = existing
        ? await prisma.quotation.update({ where: { id: existing.id }, data })
        : await prisma.quotation.create({ data: { ...data, quotationNumber: q.quotationNumber } });
      existing ? updated++ : created++;

      if (data.appointmentId) {
        await prisma.appointment.updateMany({ where: { id: data.appointmentId }, data: { quotationId: saved.id } });
      }
    }
    if (rejected.length) {
      return NextResponse.json(
        { error: `Unknown customer or missing number: ${rejected.join(', ')}`, created, updated },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true, created, updated });
  } catch (e) {
    console.error('Quotation save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
