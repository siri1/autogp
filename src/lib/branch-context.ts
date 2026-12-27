/**
 * Branch Context Utilities
 * Helpers for managing current branch in the application
 */

export interface BranchContext {
  branchId: number | null;
  branchCode: string | null;
  branchName: string | null;
}

// LocalStorage key for current branch
const BRANCH_STORAGE_KEY = 'autogp_current_branch';

/**
 * Get current branch from localStorage
 */
export function getCurrentBranch(): BranchContext {
  if (typeof window === 'undefined') {
    return { branchId: null, branchCode: null, branchName: null };
  }

  try {
    const stored = localStorage.getItem(BRANCH_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Failed to get current branch:', error);
  }

  return { branchId: null, branchCode: null, branchName: null };
}

/**
 * Set current branch in localStorage
 */
export function setCurrentBranch(context: BranchContext): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(context));
  } catch (error) {
    console.error('Failed to set current branch:', error);
  }
}

/**
 * Clear branch context
 */
export function clearBranchContext(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.removeItem(BRANCH_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear branch context:', error);
  }
}

/**
 * Get branch ID for API requests
 */
export function getBranchIdForRequest(): number | undefined {
  const branch = getCurrentBranch();
  return branch.branchId || undefined;
}

/**
 * Add branchId to query params if available
 */
export function addBranchToQueryParams(params: Record<string, any>): Record<string, any> {
  const branchId = getBranchIdForRequest();
  if (branchId) {
    return { ...params, branchId };
  }
  return params;
}

/**
 * Add branchId to request body if available
 */
export function addBranchToRequestBody(body: Record<string, any>): Record<string, any> {
  const branchId = getBranchIdForRequest();
  if (branchId && !body.branchId) {
    return { ...body, branchId };
  }
  return body;
}
