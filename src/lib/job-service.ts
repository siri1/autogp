import { PrismaClient } from '@/generated/prisma/client';
import type { Job, Quotation } from '@/lib/quotation-invoice';
import type { QuotationItem } from '@/lib/quotation-invoice';
import { calculateQuotationTotals } from '@/lib/quotation-invoice';

/**
 * Normalize vehicle plate for case-insensitive, consistent matching
 * Removes spaces, dashes, and converts to lowercase
 */
export function normalizePlate(plate: string): string {
  return plate
    .toLowerCase()
    .trim()
    .replace(/[\s\-]/g, '');
}

/**
 * Get active job card for a vehicle plate
 * Active jobs are those NOT invoiced or paid
 */
export async function getActiveJobByPlate(
  plate: string,
  prisma: PrismaClient
): Promise<any | null> {
  const normalizedPlate = normalizePlate(plate);

  const job = await prisma.job.findFirst({
    where: {
      vehiclePlate: { equals: plate, mode: 'insensitive' },
      cardStatus: { notIn: ['INVOICED', 'PAID'] }
    },
    select: {
      id: true,
      jobNumber: true,
      cardStatus: true,
      customerName: true,
      vehiclePlate: true
    }
  });

  return job;
}

export interface MergeEvent {
  timestamp: string;
  sourceQuotationId: number;
  quotationRef: string;
  itemsCount: number;
  mergedItems: Array<{
    description: string;
    qty: number;
    unitPrice: number;
    total: number;
  }>;
}

/**
 * Merge quotation items into existing job
 * Returns the updated job with merge log entry
 */
export async function mergeQuotationItemsIntoJob(
  jobId: number,
  quotationId: number,
  quotationNumber: string,
  newItems: any[],
  prisma: PrismaClient
): Promise<{
  mergedItems: number;
  updatedJob: any;
}> {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Fetch existing job
    const job = await tx.job.findUnique({
      where: { id: jobId }
    });

    if (!job) {
      throw new Error(`Job with id ${jobId} not found`);
    }

    // 2. Merge items (existing + new)
    const existingItems = Array.isArray(job.items) ? job.items : [];
    const mergedItems = [...existingItems, ...newItems];

    // 3. Recalculate totals
    const { subtotal: newSubtotal, vatAmount: newVAT, total: newTotal } =
      calculateQuotationTotals(mergedItems, 0.14);

    // 4. Build merge event with complete details
    const mergeEvent: MergeEvent = {
      timestamp: new Date().toISOString(),
      sourceQuotationId: quotationId,
      quotationRef: quotationNumber,
      itemsCount: newItems.length,
      mergedItems: newItems.map((item: any) => ({
        description: item.description || '',
        qty: item.quantity || item.qty || 0,
        unitPrice: parseFloat(String(item.unitPrice || 0)),
        total: parseFloat(String(item.total || 0))
      }))
    };

    // 5. Get existing merge log or initialize empty array
    let mergeLog: MergeEvent[] = [];
    if (job.mergeLog) {
      try {
        mergeLog = JSON.parse(job.mergeLog);
      } catch {
        mergeLog = [];
      }
    }

    // 6. Update job with merged items and merge log
    const updatedJob = await tx.job.update({
      where: { id: jobId },
      data: {
        items: mergedItems,
        subtotal: newSubtotal,
        vatAmount: newVAT,
        total: newTotal,
        mergeLog: JSON.stringify([...mergeLog, mergeEvent])
      }
    });

    // 7. Update quotation status to 'merged'
    await tx.quotation.update({
      where: { id: quotationId },
      data: { status: 'merged' }
    });

    return {
      mergedItems: newItems.length,
      updatedJob
    };
  });

  return result;
}

export interface CreateOrMergeResult {
  action: 'created' | 'merged';
  jobId: number;
  jobNumber: string;
  numberPlate: string;
  existingJobNumber?: string;
  existingJobId?: number;
  mergedItemsCount?: number;
  newTotal?: number;
}

/**
 * Create new job OR merge into existing job for same vehicle
 * Core business logic for vehicle-level job uniqueness
 */
export async function createOrMergeJobFromQuotation(
  quotationId: number,
  quotationData: {
    quotationNumber: string;
    customerName: string;
    customerId: number;
    vehiclePlate: string;
    vehicleMake: string;
    vehicleModel: string;
    items: any[];
    subtotal: number;
    vatAmount: number;
    total: number;
    serviceAdvisorName?: string;
    notes?: string;
  },
  jobNumber: string,
  prisma: PrismaClient
): Promise<CreateOrMergeResult> {
  const { vehiclePlate, items: quotationItems } = quotationData;

  // 1. Check for active job on this plate
  const activeJob = await getActiveJobByPlate(vehiclePlate, prisma);

  if (!activeJob) {
    // 2a. No active job: Create new job
    const newJob = await prisma.job.create({
      data: {
        jobNumber,
        quotationId,
        quotationNumber: quotationData.quotationNumber,
        customerId: quotationData.customerId,
        customerName: quotationData.customerName,
        vehicleMake: quotationData.vehicleMake,
        vehicleModel: quotationData.vehicleModel,
        vehiclePlate,
        startDate: new Date().toISOString().split('T')[0],
        estimatedCompletionDate: new Date(
          Date.now() + 3 * 24 * 60 * 60 * 1000
        )
          .toISOString()
          .split('T')[0],
        cardStatus: 'CHECKED_IN',
        items: quotationItems,
        subtotal: quotationData.subtotal,
        vatAmount: quotationData.vatAmount,
        total: quotationData.total,
        serviceAdvisorName: quotationData.serviceAdvisorName || 'Unassigned',
        notes: quotationData.notes || ''
      }
    });

    // Mark quotation as approved
    await prisma.quotation.update({
      where: { id: quotationId },
      data: { status: 'approved' }
    });

    return {
      action: 'created',
      jobId: newJob.id,
      jobNumber: newJob.jobNumber,
      numberPlate: newJob.vehiclePlate
    };
  } else {
    // 2b. Active job exists: Merge items
    const mergeResult = await mergeQuotationItemsIntoJob(
      activeJob.id,
      quotationId,
      quotationData.quotationNumber,
      quotationItems,
      prisma
    );

    return {
      action: 'merged',
      jobId: activeJob.id,
      jobNumber: activeJob.jobNumber,
      numberPlate: activeJob.vehiclePlate,
      existingJobNumber: activeJob.jobNumber,
      existingJobId: activeJob.id,
      mergedItemsCount: mergeResult.mergedItems,
      newTotal: mergeResult.updatedJob.total
    };
  }
}
