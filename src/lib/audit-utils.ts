import { AuditService } from '@/services/AuditService';
import createPrisma from './db';

let cachedAuditService: AuditService | null = null;

export async function getAuditService(): Promise<AuditService> {
  if (!cachedAuditService) {
    const prisma = createPrisma();
    cachedAuditService = new AuditService(prisma);
  }
  return cachedAuditService;
}

export function getAuthUserFromRequest(request: Request) {
  const headers = request.headers as any;
  const userId = headers.get('x-user-id');
  const username = headers.get('x-user-name');

  return {
    id: userId ? parseInt(userId) : null,
    name: username,
  };
}
