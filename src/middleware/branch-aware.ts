import { NextRequest, NextResponse } from 'next/server';

/**
 * Extracts and validates branch context from request headers
 * Required header: X-Branch-Id or X-Branch-Code
 */
export interface BranchContext {
  branchId?: number;
  branchCode?: string;
  userId?: number;
  isAdmin?: boolean;
}

export class BranchContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BranchContextError';
  }
}

/**
 * Extract branch context from request
 * Priority: X-Branch-Id > X-Branch-Code > x-branch-id > x-branch-code
 */
export function extractBranchContext(request: NextRequest): BranchContext {
  const context: BranchContext = {};

  // Try uppercase headers first (standard)
  const branchId = request.headers.get('X-Branch-Id');
  const branchCode = request.headers.get('X-Branch-Code');

  // Fall back to lowercase
  const branchIdLower = request.headers.get('x-branch-id');
  const branchCodeLower = request.headers.get('x-branch-code');

  // Try to extract branchId
  const id = branchId || branchIdLower;
  if (id) {
    const parsed = parseInt(id, 10);
    if (!isNaN(parsed)) {
      context.branchId = parsed;
    }
  }

  // Try to extract branchCode
  context.branchCode = branchCode || branchCodeLower || undefined;

  // Extract user context
  const userId = request.headers.get('X-User-Id');
  const isAdmin = request.headers.get('X-Is-Admin') === 'true';

  if (userId) {
    const parsed = parseInt(userId, 10);
    if (!isNaN(parsed)) {
      context.userId = parsed;
    }
  }

  if (isAdmin) {
    context.isAdmin = isAdmin;
  }

  return context;
}

/**
 * Validate branch context is present
 * Throws BranchContextError if validation fails
 */
export function validateBranchContext(context: BranchContext, required: boolean = true): void {
  if (required && !context.branchId && !context.branchCode) {
    throw new BranchContextError(
      'Branch context required. Provide X-Branch-Id or X-Branch-Code header.'
    );
  }
}

/**
 * Build branch filter for database queries
 * Returns filter object for Prisma queries
 */
export function buildBranchFilter(context: BranchContext): { branchId?: number } | {} {
  if (!context.branchId) {
    return {};
  }
  return { branchId: context.branchId };
}

/**
 * Middleware wrapper for branch context validation
 * Use this to wrap API route handlers
 */
export function withBranchContext<T extends (...args: any[]) => Promise<any>>(
  handler: T,
  options: { required?: boolean; allowAdmin?: boolean } = {}
): T {
  const { required = true, allowAdmin = true } = options;

  return (async (request: NextRequest, ...args: any[]) => {
    try {
      const context = extractBranchContext(request);

      // Allow admins to bypass branch requirement
      if (!allowAdmin || !context.isAdmin) {
        validateBranchContext(context, required);
      }

      // Attach context to request for downstream use
      (request as any).branchContext = context;

      return await handler(request, ...args);
    } catch (error) {
      if (error instanceof BranchContextError) {
        return NextResponse.json(
          {
            success: false,
            error: error.message,
            code: 'BRANCH_CONTEXT_ERROR',
            statusCode: 400,
            timestamp: new Date().toISOString()
          },
          { status: 400 }
        );
      }
      throw error;
    }
  }) as T;
}

/**
 * Get branch context from request
 * Safe to call after withBranchContext middleware
 */
export function getBranchContextFromRequest(request: NextRequest): BranchContext {
  return (request as any).branchContext || extractBranchContext(request);
}
