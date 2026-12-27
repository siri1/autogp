import createPrisma from '@/lib/db';
import { BranchContext } from '@/middleware/branch-aware';

/**
 * Service for branch-related operations
 * Handles branch lookup, validation, and context management
 */

interface BranchInfo {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

/**
 * Get branch info by ID
 */
export async function getBranchById(branchId: number): Promise<BranchInfo | null> {
  const prisma = createPrisma();
  try {
    const branch = await prisma.branch.findUnique({
      where: { id: branchId }
    });
    await prisma.$disconnect();
    return branch ? { id: branch.id, code: branch.code, name: branch.name, isActive: branch.isActive } : null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get branch info by code
 */
export async function getBranchByCode(code: string): Promise<BranchInfo | null> {
  const prisma = createPrisma();
  try {
    const branch = await prisma.branch.findUnique({
      where: { code }
    });
    await prisma.$disconnect();
    return branch ? { id: branch.id, code: branch.code, name: branch.name, isActive: branch.isActive } : null;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Resolve branch context to branch ID
 * Converts context (with code or id) into actual branch ID
 */
export async function resolveBranchId(context: BranchContext): Promise<number> {
  if (context.branchId) {
    return context.branchId;
  }

  if (context.branchCode) {
    const branch = await getBranchByCode(context.branchCode);
    if (!branch) {
      throw new Error(`Branch not found: ${context.branchCode}`);
    }
    return branch.id;
  }

  throw new Error('No branch context available');
}

/**
 * Validate user has access to branch
 * Returns true if user can access the branch
 */
export async function validateBranchAccess(userId: number, branchId: number): Promise<boolean> {
  const prisma = createPrisma();
  try {
    // For now, allow all authenticated users to access all branches
    // In future: implement branch-user mapping
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });
    await prisma.$disconnect();
    return !!user;
  } catch (error) {
    await prisma.$disconnect();
    return false;
  }
}

/**
 * Get all active branches
 */
export async function getActiveBranches(): Promise<BranchInfo[]> {
  const prisma = createPrisma();
  try {
    const branches = await prisma.branch.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, isActive: true }
    });
    await prisma.$disconnect();
    return branches;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get the default branch (usually "MAIN")
 */
export async function getDefaultBranch(): Promise<BranchInfo | null> {
  return await getBranchByCode('MAIN');
}

/**
 * Apply branch filter to Prisma query
 * Ensures query only returns data for specified branch
 */
export function applyBranchFilter<T extends { branchId?: number | null }>(
  query: T,
  branchId: number
): T & { branchId?: number } {
  return {
    ...query,
    branchId
  };
}

/**
 * Build composite index filter for branch-aware queries
 * Use for queries that need branchId + other filters
 */
export function buildBranchFilterWithConditions(
  branchId: number,
  additionalFilters?: Record<string, any>
): Record<string, any> {
  return {
    branchId,
    ...additionalFilters
  };
}

/**
 * Validate resource belongs to branch
 * Throws error if resource branchId doesn't match
 */
export function validateResourceBelongsToBranch(
  resourceBranchId: number | null,
  requestedBranchId: number,
  resourceType: string
): void {
  if (resourceBranchId !== requestedBranchId) {
    throw new Error(
      `${resourceType} does not belong to branch ${requestedBranchId}`
    );
  }
}
