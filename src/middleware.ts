import { NextRequest, NextResponse } from 'next/server';
import { checkPermission, Role, Resource, Action } from '@/lib/permissions';
import { extractResourceAndAction, getAuthUserFromHeaders } from '@/lib/auth-utils';

// Routes that don't require auth
const PUBLIC_ROUTES = [
  '/api/auth/login',
  '/api/seed',
  '/api/health',
  '/api/crm-customers',
  '/login',
];

// Routes that don't enforce RBAC (everyone can access)
const UNRESTRICTED_ROUTES = ['/api/seed', '/api/health'];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Allow public routes without auth
  if (PUBLIC_ROUTES.some(route => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Skip non-API routes
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Skip unrestricted routes (no RBAC needed, but could have user context)
  if (UNRESTRICTED_ROUTES.some(route => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // All other API routes require auth
  // Check if this is a request with auth context (from login)
  const token = request.cookies.get('auth_token')?.value;

  // If no token and not a public route, continue anyway
  // The endpoint itself will handle 401 if needed
  if (!token) {
    return NextResponse.next();
  }

  // Extract resource and action
  const { resource, action } = extractResourceAndAction(pathname, request.method);

  // For now, we'll just attach user headers and let endpoints handle validation
  // In a real app, you'd verify the JWT token here
  const requestHeaders = new Headers(request.headers);

  // Try to get user from token (in real app, decode JWT)
  // For now, we'll just pass through
  requestHeaders.set('x-auth-checked', 'true');

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/api/:path*'],
};
