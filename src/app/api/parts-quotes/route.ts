import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.partsQuote.findMany({ orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('parts-quotes load error:', e);
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = ['quoteNumber', 'date', 'validUntil', 'customerName', 'customerPhone', 'items', 'subtotal', 'vatRate', 'vatAmount', 'total', 'status', 'notes', 'invoiceNumber', 'invoiceDate'] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const prisma = createPrisma();
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });
    for (const item of items) {
      const data = pick(item, FIELDS);
      const existing = item.quoteNumber
        ? await prisma.partsQuote.findUnique({ where: { quoteNumber: item.quoteNumber } })
        : null;
      if (existing) await prisma.partsQuote.update({ where: { id: existing.id }, data });
      else await prisma.partsQuote.create({ data });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('parts-quotes save error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
