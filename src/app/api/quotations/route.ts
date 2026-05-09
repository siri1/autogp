import { NextResponse } from 'next/server';
import { SAMPLE_QUOTATIONS } from '@/lib/quotation-invoice';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json(SAMPLE_QUOTATIONS);
  try {
    const prisma = createPrisma();
    const rows = await prisma.quotation.findMany({ orderBy: { id: 'asc' } });
    await prisma.$disconnect();
    return NextResponse.json(rows.length ? rows : SAMPLE_QUOTATIONS);
  } catch {
    return NextResponse.json(SAMPLE_QUOTATIONS);
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const quotations = await req.json();
    const prisma = createPrisma();

    // Transform quotations to ensure required fields exist
    const validQuotations = quotations.map((q: any) => ({
      quotationNumber: q.quotationNumber || `QT-${Date.now()}`,
      date: q.date || new Date().toISOString().split('T')[0],
      validUntil: q.validUntil || new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0],
      customerId: q.customerId || 0,
      customerName: q.customerName || 'Unknown',
      customerPhone: q.customerPhone || '',
      customerEmail: q.customerEmail || '',
      vehicleMake: q.vehicleMake || '',
      vehicleModel: q.vehicleModel || '',
      vehiclePlate: q.vehiclePlate || '',
      items: q.items || [],
      subtotal: q.subtotal || 0,
      vatRate: q.vatRate || 0.14,
      vatAmount: q.vatAmount || 0,
      total: q.total || 0,
      notes: q.notes || '',
      status: q.status || 'draft',
      createdBy: q.createdBy || 'system',
      approvedDate: q.approvedDate || null,
    }));

    // Validate required fields
    const invalid = validQuotations.filter((q: any) => !q.quotationNumber || !q.customerId);
    if (invalid.length > 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        {
          error: `${invalid.length} quotations missing required fields: quotationNumber, customerId`,
          invalidCount: invalid.length
        },
        { status: 400 }
      );
    }

    // Deduplicate by quotationNumber (keep last occurrence)
    const uniqueQuotations: any[] = Array.from(
      new Map(validQuotations.map((q: any) => [q.quotationNumber, q])).values()
    );

    // Upsert instead of delete-all - preserve existing records
    let created = 0, updated = 0;

    for (const qt of uniqueQuotations) {
      const existing = await prisma.quotation.findFirst({
        where: { quotationNumber: qt.quotationNumber }
      });

      if (existing) {
        await prisma.quotation.update({
          where: { id: existing.id },
          data: qt
        });
        updated++;
      } else {
        await prisma.quotation.create({ data: qt });
        created++;
      }
    }

    await prisma.$disconnect();
    return NextResponse.json({ ok: true, created, updated });
  } catch (e) {
    console.error('Quotation POST error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
