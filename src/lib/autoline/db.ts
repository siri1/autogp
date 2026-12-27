import createPrisma from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';

export type Db = Prisma.TransactionClient;

/** A rule the user broke (shown to them), as opposed to a fault. */
export class BusinessError extends Error {}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Run work in one transaction, so stock and ledger can never drift apart. */
export async function inTransaction<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const prisma = createPrisma();
  try {
    return await prisma.$transaction(work, { timeout: 30000 });
  } finally {
    await prisma.$disconnect();
  }
}
