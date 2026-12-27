import { NextRequest } from 'next/server';

export interface PaginationParams {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export function getPaginationParams(request: NextRequest): PaginationParams {
  const url = new URL(request.url);
  const page = Math.max(
    1,
    parseInt(url.searchParams.get('page') || '1')
  );
  const pageSize = Math.min(
    100,
    Math.max(
      1,
      parseInt(url.searchParams.get('pageSize') || '20')
    )
  );

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
  };
}
