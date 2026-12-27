import { PrismaClient } from '@/generated/prisma/client';
import createPrisma from './db';

export async function withTransaction<T>(
  callback: (prisma: PrismaClient) => Promise<T>
): Promise<T> {
  const prisma = createPrisma();

  try {
    return await prisma.$transaction(async (tx) => {
      return callback(tx as PrismaClient);
    });
  } catch (error) {
    console.error('Transaction failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}
