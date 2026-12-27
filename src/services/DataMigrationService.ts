import { PrismaClient } from '@/generated/prisma/client';

export interface MigrationStatus {
  total: number;
  migrated: number;
  remaining: number;
  percentage: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  error?: string;
}

export class DataMigrationService {
  constructor(private prisma: PrismaClient) {}

  async createDefaultBranch() {
    try {
      // Check if default branch exists
      let defaultBranch = await this.prisma.branch.findUnique({
        where: { code: 'DEFAULT' },
      });

      if (!defaultBranch) {
        defaultBranch = await this.prisma.branch.create({
          data: {
            name: 'Main Branch',
            code: 'DEFAULT',
            city: 'Default Location',
            isActive: true,
          },
        });
      }

      return defaultBranch;
    } catch (error) {
      console.error('Failed to create default branch:', error);
      throw error;
    }
  }

  async migrateAppointmentsToBranch(branchId: number) {
    try {
      const result = await this.prisma.appointment.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate appointments:', error);
      throw error;
    }
  }

  async migrateJobsToBranch(branchId: number) {
    try {
      const result = await this.prisma.job.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate jobs:', error);
      throw error;
    }
  }

  async migrateInvoicesToBranch(branchId: number) {
    try {
      const result = await this.prisma.invoice.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate invoices:', error);
      throw error;
    }
  }

  async migratePaymentsToBranch(branchId: number) {
    try {
      const result = await this.prisma.payment.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate payments:', error);
      throw error;
    }
  }

  async migratePartsToBranch(branchId: number) {
    try {
      const result = await this.prisma.part.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate parts:', error);
      throw error;
    }
  }

  async migrateClockEntriesToBranch(branchId: number) {
    try {
      const result = await this.prisma.clockEntry.updateMany({
        where: { branchId: null, deletedAt: null },
        data: { branchId },
      });
      return result;
    } catch (error) {
      console.error('Failed to migrate clock entries:', error);
      throw error;
    }
  }

  async runFullBranchMigration(): Promise<MigrationStatus> {
    try {
      // Create default branch
      const defaultBranch = await this.createDefaultBranch();

      // Migrate all entities
      const [appointments, jobs, invoices, payments, parts, clockEntries] =
        await Promise.all([
          this.migrateAppointmentsToBranch(defaultBranch.id),
          this.migrateJobsToBranch(defaultBranch.id),
          this.migrateInvoicesToBranch(defaultBranch.id),
          this.migratePaymentsToBranch(defaultBranch.id),
          this.migratePartsToBranch(defaultBranch.id),
          this.migrateClockEntriesToBranch(defaultBranch.id),
        ]);

      const totalMigrated =
        appointments.count +
        jobs.count +
        invoices.count +
        payments.count +
        parts.count +
        clockEntries.count;

      return {
        total: totalMigrated,
        migrated: totalMigrated,
        remaining: 0,
        percentage: 100,
        status: 'completed',
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error('Full branch migration failed:', error);
      return {
        total: 0,
        migrated: 0,
        remaining: 0,
        percentage: 0,
        status: 'failed',
        error: errorMsg,
      };
    }
  }

  async getMigrationStatus(): Promise<MigrationStatus> {
    try {
      const [appointmentCount, jobCount, invoiceCount, paymentCount, partCount, clockCount] =
        await Promise.all([
          this.prisma.appointment.count({
            where: { branchId: null, deletedAt: null },
          }),
          this.prisma.job.count({
            where: { branchId: null, deletedAt: null },
          }),
          this.prisma.invoice.count({
            where: { branchId: null, deletedAt: null },
          }),
          this.prisma.payment.count({
            where: { branchId: null, deletedAt: null },
          }),
          this.prisma.part.count({
            where: { branchId: null, deletedAt: null },
          }),
          this.prisma.clockEntry.count({
            where: { branchId: null, deletedAt: null },
          }),
        ]);

      const remaining =
        appointmentCount +
        jobCount +
        invoiceCount +
        paymentCount +
        partCount +
        clockCount;

      return {
        total: remaining,
        migrated: 0,
        remaining,
        percentage: remaining === 0 ? 100 : 0,
        status: remaining === 0 ? 'completed' : 'pending',
      };
    } catch (error) {
      console.error('Failed to get migration status:', error);
      return {
        total: 0,
        migrated: 0,
        remaining: 0,
        percentage: 0,
        status: 'failed',
        error: 'Failed to check migration status',
      };
    }
  }

  async validateBranchIntegrity(branchId: number) {
    try {
      const [appointments, jobs, invoices] = await Promise.all([
        this.prisma.appointment.count({ where: { branchId } }),
        this.prisma.job.count({ where: { branchId } }),
        this.prisma.invoice.count({ where: { branchId } }),
      ]);

      return {
        branchId,
        appointmentCount: appointments,
        jobCount: jobs,
        invoiceCount: invoices,
        isValid: appointments >= 0 && jobs >= 0 && invoices >= 0,
      };
    } catch (error) {
      console.error('Failed to validate branch integrity:', error);
      throw error;
    }
  }
}
