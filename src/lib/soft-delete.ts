import { PrismaClient } from '@/generated/prisma/client';

export interface SoftDeleteOptions {
  include?: Record<string, any>;
  orderBy?: Record<string, any>;
  take?: number;
  skip?: number;
}

/**
 * Get active records (not soft deleted)
 */
export function getActiveWhere(entityType: 'appointment' | 'job' | 'invoice' | 'payment' | 'part' | 'clockEntry') {
  return { deletedAt: null };
}

/**
 * Get deleted records
 */
export function getDeletedWhere(entityType: 'appointment' | 'job' | 'invoice' | 'payment' | 'part' | 'clockEntry') {
  return { deletedAt: { not: null } };
}

/**
 * Soft delete helper - mark as deleted instead of removing
 */
export async function softDelete<T>(
  model: any,
  id: number,
  where?: Record<string, any>
): Promise<T> {
  return model.update({
    where: { id, ...where },
    data: { deletedAt: new Date() },
  });
}

/**
 * Restore a soft deleted record
 */
export async function restoreDeleted<T>(
  model: any,
  id: number,
  where?: Record<string, any>
): Promise<T> {
  return model.update({
    where: { id, ...where },
    data: { deletedAt: null },
  });
}

/**
 * Permanently delete a soft deleted record (with audit)
 */
export async function permanentlyDelete<T>(
  model: any,
  id: number,
  where?: Record<string, any>
): Promise<T> {
  return model.delete({
    where: { id, ...where },
  });
}

/**
 * Query active records with soft delete filter
 */
export async function queryActive<T>(
  model: any,
  where?: Record<string, any>,
  options?: SoftDeleteOptions
): Promise<T[]> {
  return model.findMany({
    where: { ...where, deletedAt: null },
    ...options,
  });
}

/**
 * Count active records
 */
export async function countActive(
  model: any,
  where?: Record<string, any>
): Promise<number> {
  return model.count({
    where: { ...where, deletedAt: null },
  });
}

/**
 * Get deleted records for audit trail
 */
export async function getDeleted<T>(
  model: any,
  where?: Record<string, any>,
  options?: SoftDeleteOptions
): Promise<T[]> {
  return model.findMany({
    where: { ...where, deletedAt: { not: null } },
    ...options,
  });
}

/**
 * Purge soft deleted records older than N days
 */
export async function purgeOldDeleted(
  model: any,
  daysOld: number = 90
): Promise<number> {
  const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

  const result = await model.deleteMany({
    where: {
      deletedAt: {
        lt: cutoffDate,
      },
    },
  });

  return result.count;
}

/**
 * Batch soft delete records
 */
export async function batchSoftDelete(
  model: any,
  ids: number[]
): Promise<{ count: number }> {
  return model.updateMany({
    where: { id: { in: ids } },
    data: { deletedAt: new Date() },
  });
}

/**
 * Batch restore records
 */
export async function batchRestore(
  model: any,
  ids: number[]
): Promise<{ count: number }> {
  return model.updateMany({
    where: { id: { in: ids } },
    data: { deletedAt: null },
  });
}
