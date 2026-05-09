import { NextResponse } from 'next/server';
import createPrisma from '@/lib/db';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ ok: true });

  try {
    const { id } = await params;
    const { status, jobNumber } = await req.json();
    const prisma = createPrisma();

    if (status !== 'completed') {
      await prisma.$disconnect();
      return NextResponse.json(
        { error: 'Invalid status. Only "completed" is supported.' },
        { status: 400 }
      );
    }

    // Try to find and update job by ID first, then by jobNumber
    let job = null;
    const jobId = parseInt(id);

    // Try numeric ID first
    if (!isNaN(jobId)) {
      job = await prisma.job.findUnique({
        where: { id: jobId }
      });

      if (job) {
        job = await prisma.job.update({
          where: { id: jobId },
          data: {
            status: 'completed',
            actualCompletionDate: new Date().toISOString().split('T')[0]
          }
        });
      }
    }

    // If not found by ID and jobNumber provided, try jobNumber
    if (!job && jobNumber) {
      job = await prisma.job.findUnique({
        where: { jobNumber }
      });

      if (job) {
        job = await prisma.job.update({
          where: { jobNumber },
          data: {
            status: 'completed',
            actualCompletionDate: new Date().toISOString().split('T')[0]
          }
        });
      }
    }

    // If job not found in database, that's OK - vehicle completion doesn't depend on job existing
    // (Jobs are in-memory in this phase; DB has VehicleInService records instead)
    await prisma.$disconnect();

    return NextResponse.json({
      ok: true,
      jobFound: !!job,
      job: job || { jobNumber, message: 'Job not found in DB but vehicle completion proceeding' },
      status: 200
    });
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Job status update error:', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
