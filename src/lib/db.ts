import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const shared = globalThis as unknown as { prisma?: PrismaClient };

function connect() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  const client = new PrismaClient({
    adapter,
    transactionOptions: { maxWait: 10000, timeout: 30000 },
  });
  // Routes call $disconnect() after each request; closing a shared pool would
  // break other requests that are still running.
  client.$disconnect = async () => {};
  return client;
}

/** One client, and so one connection pool, per server process. */
const createPrisma = () => (shared.prisma ??= connect());

export default createPrisma;
