import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';
import { BusinessError, inTransaction } from '@/lib/autoline/db';
import { ACC, post } from '@/lib/autoline/ledger';
import { stockStatus } from '@/lib/autoline/stock';
import { pick } from '@/lib/persist';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  const prisma = createPrisma();
  try {
    return NextResponse.json(await prisma.part.findMany({ where: { deletedAt: null }, orderBy: { id: 'asc' } }));
  } catch (e) {
    console.error('Parts GET error:', e);
    return NextResponse.json({ error: 'Failed to load parts' }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}

const FIELDS = [
  'name', 'description', 'category', 'manufacturer', 'currentStock', 'minimumStock', 'maximumStock',
  'reorderPoint', 'unit', 'costPrice', 'sellPrice', 'location', 'lastRestocked', 'lastSold', 'supplierName',
] as const;

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  try {
    const items = await req.json();
    if (!Array.isArray(items)) return NextResponse.json({ error: 'Expected an array' }, { status: 400 });

    await inTransaction(async db => {
      for (const item of items) {
        if (!item.partNumber) continue;
        const existing = await db.part.findUnique({ where: { partNumber: item.partNumber } });
        const data = pick(item, FIELDS);

        const supplierName = (item.supplierName || 'Unassigned supplier').trim();
        const supplier =
          (await db.supplier.findFirst({ where: { name: supplierName } })) ??
          (await db.supplier.create({ data: { name: supplierName, contactPerson: '', phone: '', email: '', address: '' } }));

        const row = {
          ...data,
          supplierId: supplier.id,
          supplierName,
          status: stockStatus(data.currentStock ?? 0, data.reorderPoint ?? 0),
        };

        const before = existing ? existing.currentStock * existing.costPrice : 0;
        const after = (row.currentStock ?? 0) * (row.costPrice ?? 0);
        if (existing) {
          await db.part.update({ where: { id: existing.id }, data: row });
        } else {
          await db.part.create({
            data: {
              description: '', category: '', manufacturer: '', unit: 'un', location: '',
              lastRestocked: '', lastSold: '', name: item.partNumber, ...row, partNumber: item.partNumber,
            },
          });
        }
        // stock keyed in on the parts screen still has to reach the ledger
        const change = after - before;
        if (Math.abs(change) >= 0.005) {
          await post(db, 'SM', `SM-${item.partNumber}-${Date.now()}`, `Stock value change ${item.partNumber}`, [
            { account: ACC.STOCK, debit: change },
            { account: existing ? ACC.WRITE_OFF : ACC.CAPITAL, credit: change },
          ]);
        }
      }
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Parts save error:', e);
    const status = e instanceof BusinessError ? 409 : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status });
  }
}
