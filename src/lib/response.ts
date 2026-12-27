export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    total?: number;
    page?: number;
    pageSize?: number;
    hasMore?: boolean;
  };
  timestamp?: string;
}

export interface ErrorResponse {
  success: false;
  error: string;
  code?: string;
  statusCode: number;
  timestamp: string;
}

export function successResponse<T>(
  data: T,
  meta?: { total?: number; page?: number; pageSize?: number; hasMore?: boolean }
): ApiResponse<T> {
  return {
    success: true,
    data,
    meta,
    timestamp: new Date().toISOString(),
  };
}

export function errorResponse(
  message: string,
  code?: string,
  statusCode: number = 500
): ErrorResponse {
  return {
    success: false,
    error: message,
    code,
    statusCode,
    timestamp: new Date().toISOString(),
  };
}

export function listResponse<T>(
  data: T[],
  total: number,
  page: number,
  pageSize: number
): ApiResponse<T[]> {
  return {
    success: true,
    data,
    meta: {
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
    },
    timestamp: new Date().toISOString(),
  };
}
