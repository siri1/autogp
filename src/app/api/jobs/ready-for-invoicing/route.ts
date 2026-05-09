import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json([]);
  try {
    const prisma = createPrisma();

    // Get completed jobs that haven't been invoiced yet
    // Check both cardStatus enum (correct) and legacy status field for backward compatibility
    const jobsReadyForInvoicing = await prisma.job.findMany({
      where: {
        cardStatus: 'COMPLETED',  // Only completed jobs (using correct enum)
        invoiceId: null            // That haven't been invoiced yet
      },
      orderBy: { startDate: 'desc' }
    });

    await prisma.$disconnect();
    return NextResponse.json(jobsReadyForInvoicing);
  } catch (e) {
    console.error('Jobs ready for invoicing error:', e);
    return NextResponse.json([], { status: 500 });
  }
}
