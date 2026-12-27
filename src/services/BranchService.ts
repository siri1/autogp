import { PrismaClient } from '@/generated/prisma/client';

export interface CreateBranchDTO {
  name: string;
  code: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  managerId?: number;
}

export class BranchService {
  constructor(private prisma: PrismaClient) {}

  async createBranch(data: CreateBranchDTO) {
    try {
      const branch = await this.prisma.branch.create({
        data: {
          name: data.name,
          code: data.code,
          address: data.address,
          city: data.city,
          phone: data.phone,
          email: data.email,
          managerId: data.managerId,
          isActive: true,
        },
      });
      return branch;
    } catch (error) {
      console.error('Failed to create branch:', error);
      throw error;
    }
  }

  async getBranch(branchId: number) {
    try {
      const branch = await this.prisma.branch.findUnique({
        where: { id: branchId, deletedAt: null },
        include: {
          manager: true,
        },
      });
      return branch;
    } catch (error) {
      console.error('Failed to get branch:', error);
      throw error;
    }
  }

  async getBranchByCode(code: string) {
    try {
      const branch = await this.prisma.branch.findUnique({
        where: { code },
      });
      return branch?.deletedAt === null ? branch : null;
    } catch (error) {
      console.error('Failed to get branch by code:', error);
      throw error;
    }
  }

  async listBranches() {
    try {
      const branches = await this.prisma.branch.findMany({
        where: { deletedAt: null, isActive: true },
        orderBy: { name: 'asc' },
        include: {
          manager: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
      return branches;
    } catch (error) {
      console.error('Failed to list branches:', error);
      throw error;
    }
  }

  async updateBranch(branchId: number, data: Partial<CreateBranchDTO>) {
    try {
      const branch = await this.prisma.branch.update({
        where: { id: branchId },
        data: {
          ...data,
          updatedAt: new Date(),
        },
      });
      return branch;
    } catch (error) {
      console.error('Failed to update branch:', error);
      throw error;
    }
  }

  async deleteBranch(branchId: number) {
    try {
      const branch = await this.prisma.branch.update({
        where: { id: branchId },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });
      return branch;
    } catch (error) {
      console.error('Failed to delete branch:', error);
      throw error;
    }
  }

  async restoreBranch(branchId: number) {
    try {
      const branch = await this.prisma.branch.update({
        where: { id: branchId },
        data: {
          deletedAt: null,
          isActive: true,
        },
      });
      return branch;
    } catch (error) {
      console.error('Failed to restore branch:', error);
      throw error;
    }
  }

  async assignManager(branchId: number, managerId: number) {
    try {
      const branch = await this.prisma.branch.update({
        where: { id: branchId },
        data: { managerId },
        include: { manager: true },
      });
      return branch;
    } catch (error) {
      console.error('Failed to assign manager:', error);
      throw error;
    }
  }

  async getBranchStats(branchId: number) {
    try {
      const [appointmentCount, jobCount, invoiceCount, totalRevenue] =
        await Promise.all([
          this.prisma.appointment.count({
            where: { branchId, deletedAt: null },
          }),
          this.prisma.job.count({
            where: { branchId, deletedAt: null },
          }),
          this.prisma.invoice.count({
            where: { branchId, deletedAt: null },
          }),
          this.prisma.invoice.aggregate({
            where: { branchId, deletedAt: null },
            _sum: { total: true },
          }),
        ]);

      return {
        appointmentCount,
        jobCount,
        invoiceCount,
        totalRevenue: totalRevenue._sum.total || 0,
      };
    } catch (error) {
      console.error('Failed to get branch stats:', error);
      throw error;
    }
  }
}
