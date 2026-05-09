import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL) return NextResponse.json(null);

  try {
    const { id } = await params;
    const prisma = createPrisma();

    const job = await prisma.job.findUnique({
      where: { id: parseInt(id) },
      include: { invoice: true }
    });

    if (!job) {
      await prisma.$disconnect();
      return NextResponse.json(null, { status: 404 });
    }

    // Parse items if stored as JSON string
    let items = [];
    if (job.items) {
      items = typeof job.items === 'string' ? JSON.parse(job.items) : job.items;
    }

    // Fetch clocking records for this job
    const clockEntries = await prisma.clockEntry.findMany({
      where: { jobId: parseInt(id) },
      orderBy: { clockInTime: 'asc' }
    });

    // Calculate total hours from clocking
    const totalClockingHours = clockEntries.reduce((sum, entry) => {
      if (entry.clockOutTime) {
        const minutes =
          (entry.clockOutTime.getTime() - entry.clockInTime.getTime()) / 60000;
        return sum + minutes / 60;
      }
      return sum;
    }, 0);

    // Get quoted labour hours from job items
    const quotedLabourHours = items
      .filter((item: any) => item.isLabor)
      .reduce((sum: number, item: any) => sum + (item.estimatedHours || 0), 0);

    // Calculate hours discrepancy
    const hoursDifference = Math.abs(totalClockingHours - quotedLabourHours);
    const hasHoursMismatch = hoursDifference > 0.5; // tolerance of 30 minutes

    await prisma.$disconnect();

    return NextResponse.json({
      job: {
        ...job,
        items
      },
      clockEntries,
      summary: {
        quotedLabourHours,
        totalClockingHours,
        hoursDifference,
        hasHoursMismatch
      }
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job fetch error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
