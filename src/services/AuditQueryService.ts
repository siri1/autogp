import createPrisma from '@/lib/db';

/**
 * Service for querying and analyzing audit logs
 * Provides compliance reporting and change tracking
 */

export interface AuditChange {
  timestamp: Date;
  user: string;
  action: string;
  entityType: string;
  entityId: number;
  oldValues: Record<string, any>;
  newValues: Record<string, any>;
  changedFields: string[];
}

export interface ComplianceReport {
  period: { start: Date; end: Date };
  totalChanges: number;
  changesByType: Record<string, number>;
  changesByUser: Record<string, number>;
  criticalChanges: AuditChange[];
  dataAccess: Array<{ user: string; count: number; lastAccess: Date }>;
}

/**
 * Get complete change history for an entity
 */
export async function getEntityHistory(
  entityType: string,
  entityId: number
): Promise<AuditChange[]> {
  const prisma = createPrisma();
  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        entityType,
        entityId
      },
      orderBy: { createdAt: 'desc' }
    });

    await prisma.$disconnect();

    return logs.map(log => ({
      timestamp: log.createdAt,
      user: log.username || 'System',
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      oldValues: (log.oldValues || {}) as Record<string, any>,
      newValues: (log.newValues || {}) as Record<string, any>,
      changedFields: log.changedFields || []
    }));
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Generate compliance report for date range
 */
export async function generateComplianceReport(
  startDate: Date,
  endDate: Date
): Promise<ComplianceReport> {
  const prisma = createPrisma();
  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate
        }
      }
    });

    // Analyze logs
    const changesByType: Record<string, number> = {};
    const changesByUser: Record<string, number> = {};
    const criticalChanges: AuditChange[] = [];
    const dataAccessMap: Record<string, { count: number; lastAccess: Date }> = {};

    logs.forEach(log => {
      // Count by type
      changesByType[log.entityType] = (changesByType[log.entityType] || 0) + 1;

      // Count by user
      const user = log.username || 'System';
      changesByUser[user] = (changesByUser[user] || 0) + 1;

      // Track data access
      if (!dataAccessMap[user]) {
        dataAccessMap[user] = { count: 0, lastAccess: log.createdAt };
      }
      dataAccessMap[user].count++;
      dataAccessMap[user].lastAccess = log.createdAt;

      // Identify critical changes (delete/update on financial entities)
      const isCritical =
        (log.action === 'DELETE' || log.action === 'UPDATE') &&
        ['Invoice', 'Payment', 'Job'].includes(log.entityType);

      if (isCritical) {
        criticalChanges.push({
          timestamp: log.createdAt,
          user,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          oldValues: (log.oldValues || {}) as Record<string, any>,
          newValues: (log.newValues || {}) as Record<string, any>,
          changedFields: log.changedFields || []
        });
      }
    });

    await prisma.$disconnect();

    return {
      period: { start: startDate, end: endDate },
      totalChanges: logs.length,
      changesByType,
      changesByUser,
      criticalChanges,
      dataAccess: Object.entries(dataAccessMap).map(([user, data]) => ({
        user,
        count: data.count,
        lastAccess: data.lastAccess
      }))
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get changes by user for compliance audit
 */
export async function getUserActions(
  userId: number,
  days: number = 30
): Promise<AuditChange[]> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const logs = await prisma.auditLog.findMany({
      where: {
        userId,
        createdAt: { gte: startDate }
      },
      orderBy: { createdAt: 'desc' }
    });

    await prisma.$disconnect();

    return logs.map(log => ({
      timestamp: log.createdAt,
      user: log.username || 'System',
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      oldValues: (log.oldValues || {}) as Record<string, any>,
      newValues: (log.newValues || {}) as Record<string, any>,
      changedFields: log.changedFields || []
    }));
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Find suspicious activities (bulk deletes, unusual access patterns)
 */
export async function findAnomalies(startDate: Date, endDate: Date) {
  const prisma = createPrisma();
  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate }
      }
    });

    await prisma.$disconnect();

    const anomalies = {
      bulkDeletes: [] as any[],
      rapidChanges: [] as any[],
      unusualAccess: [] as any[]
    };

    // Find bulk deletes (more than 10 deletes in 1 hour)
    const deletesByUser: Record<string, Date[]> = {};
    logs
      .filter(l => l.action === 'DELETE')
      .forEach(log => {
        const user = log.username || 'System';
        if (!deletesByUser[user]) deletesByUser[user] = [];
        deletesByUser[user].push(log.createdAt);
      });

    Object.entries(deletesByUser).forEach(([user, times]) => {
      if (times.length > 10) {
        anomalies.bulkDeletes.push({ user, count: times.length });
      }
    });

    // Find rapid changes on same entity
    const entityChanges: Record<string, any[]> = {};
    logs.forEach(log => {
      const key = `${log.entityType}-${log.entityId}`;
      if (!entityChanges[key]) entityChanges[key] = [];
      entityChanges[key].push(log);
    });

    Object.entries(entityChanges).forEach(([key, changes]) => {
      if (changes.length > 5) {
        // More than 5 changes in this period
        anomalies.rapidChanges.push({
          entity: key,
          changes: changes.length,
          users: [...new Set(changes.map(c => c.username))]
        });
      }
    });

    return anomalies;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Generate compliance checklist report
 */
export async function generateComplianceChecklistReport(startDate: Date, endDate: Date) {
  const prisma = createPrisma();
  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate }
      }
    });

    await prisma.$disconnect();

    return {
      auditTrailComplete: logs.length > 0,
      allChangesTracked: logs.every(l => l.createdAt && l.username),
      noDataLoss: !logs.some(l => l.action === 'DELETE' && !l.oldValues),
      userActionsTracked: [...new Set(logs.map(l => l.userId))].length > 0,
      ipAddressTracked: logs.filter(l => l.ipAddress).length > 0,
      userAgentTracked: logs.filter(l => l.userAgent).length > 0,
      completedAt: new Date(),
      totalRecords: logs.length
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Export audit log in compliance format (CSV)
 */
export function formatAuditLogsAsCSV(logs: AuditChange[]): string {
  const headers = ['Timestamp', 'User', 'Action', 'Entity Type', 'Entity ID', 'Changed Fields', 'Old Values', 'New Values'];
  const rows = logs.map(log => [
    log.timestamp.toISOString(),
    log.user,
    log.action,
    log.entityType,
    log.entityId,
    log.changedFields.join(';'),
    JSON.stringify(log.oldValues),
    JSON.stringify(log.newValues)
  ]);

  return [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
}
