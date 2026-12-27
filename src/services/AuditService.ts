import { PrismaClient } from '@/generated/prisma/client';
import { randomUUID as uuidv4 } from 'crypto';

export class AuditService {
  constructor(private prisma: PrismaClient) {}

  private getClientIp(request: Request): string {
    const headers = request.headers as any;
    return headers.get('x-forwarded-for') ||
           headers.get('x-real-ip') ||
           'unknown';
  }

  private getUserAgent(request: Request): string {
    const headers = request.headers as any;
    return headers.get('user-agent') || 'unknown';
  }

  async logCreate(
    request: Request,
    entityType: string,
    entityId: number,
    newValues: Record<string, any>,
    userId: number | null,
    username: string | null
  ) {
    const correlationId = uuidv4();

    try {
      await this.prisma.auditLog.create({
        data: {
          entityType,
          entityId,
          action: 'CREATE',
          oldValues: undefined,
          newValues,
          changedFields: Object.keys(newValues),
          userId,
          username,
          ipAddress: this.getClientIp(request),
          userAgent: this.getUserAgent(request),
          correlationId,
        },
      });
    } catch (error) {
      console.error('Failed to log CREATE audit:', error);
    }

    return correlationId;
  }

  async logUpdate(
    request: Request,
    entityType: string,
    entityId: number,
    oldValues: Record<string, any>,
    newValues: Record<string, any>,
    userId: number | null,
    username: string | null
  ) {
    const changedFields: string[] = [];

    for (const key in newValues) {
      if (JSON.stringify(oldValues[key]) !== JSON.stringify(newValues[key])) {
        changedFields.push(key);
      }
    }

    if (changedFields.length === 0) {
      return null;
    }

    const correlationId = uuidv4();

    try {
      await this.prisma.auditLog.create({
        data: {
          entityType,
          entityId,
          action: 'UPDATE',
          oldValues,
          newValues,
          changedFields,
          userId,
          username,
          ipAddress: this.getClientIp(request),
          userAgent: this.getUserAgent(request),
          correlationId,
        },
      });
    } catch (error) {
      console.error('Failed to log UPDATE audit:', error);
    }

    return correlationId;
  }

  async logDelete(
    request: Request,
    entityType: string,
    entityId: number,
    deletedValues: Record<string, any>,
    userId: number | null,
    username: string | null
  ) {
    const correlationId = uuidv4();

    try {
      await this.prisma.auditLog.create({
        data: {
          entityType,
          entityId,
          action: 'DELETE',
          oldValues: deletedValues,
          newValues: undefined,
          changedFields: Object.keys(deletedValues),
          userId,
          username,
          ipAddress: this.getClientIp(request),
          userAgent: this.getUserAgent(request),
          correlationId,
        },
      });
    } catch (error) {
      console.error('Failed to log DELETE audit:', error);
    }

    return correlationId;
  }

  async getEntityHistory(entityType: string, entityId: number) {
    try {
      return await this.prisma.auditLog.findMany({
        where: { entityType, entityId },
        orderBy: { createdAt: 'asc' },
        take: 100,
      });
    } catch (error) {
      console.error('Failed to get entity history:', error);
      return [];
    }
  }

  async getUserActions(userId: number, days: number = 30) {
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      return await this.prisma.auditLog.findMany({
        where: {
          userId,
          createdAt: { gte: since },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    } catch (error) {
      console.error('Failed to get user actions:', error);
      return [];
    }
  }
}
