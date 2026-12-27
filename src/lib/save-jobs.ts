import createPrisma from '@/lib/db';
import { pick } from '@/lib/persist';

const FIELDS = [
  'quotationNumber', 'customerName', 'vehicleMake', 'vehicleModel', 'vehiclePlate', 'startDate',
  'estimatedCompletionDate', 'actualCompletionDate', 'status', 'assignedTechnicianName', 'items',
  'subtotal', 'vatAmount', 'total', 'notes', 'paymentStatus',
] as const;

/** Save the job list sent by the Quotations and Appointments screens. */
export async function saveJobList(jobs: any[]) {
  const prisma = createPrisma();
  const rejected: string[] = [];
  let saved = 0;
  try {
    for (const job of jobs) {
      const existing = job.jobNumber
        ? await prisma.job.findUnique({ where: { jobNumber: job.jobNumber }, include: { invoice: true } })
        : null;
      // an invoiced job is an accounting record: screens cannot rewrite it
      if (existing?.invoice) continue;

      const customer = await prisma.customer.findUnique({ where: { id: Number(job.customerId) || 0 } });
      if (!job.jobNumber || (!existing && !customer)) {
        rejected.push(job.jobNumber ?? '(no number)');
        continue;
      }
      const data = pick(job, FIELDS);
      if (customer) data.customerId = customer.id;

      let id = existing?.id;
      if (existing) {
        await prisma.job.update({ where: { id: existing.id }, data });
      } else {
        const today = new Date().toISOString().split('T')[0];
        id = (await prisma.job.create({
          data: {
            vehiclePlate: '', startDate: today, estimatedCompletionDate: today,
            customerName: customer!.name, ...data, jobNumber: job.jobNumber, customerId: customer!.id,
          },
        })).id;
      }
      if (Number(job.appointmentId) > 0) {
        await prisma.appointment.updateMany({ where: { id: Number(job.appointmentId), jobCardId: null }, data: { jobCardId: id } });
      }
      saved++;
    }
    return { saved, rejected };
  } finally {
    await prisma.$disconnect();
  }
}
