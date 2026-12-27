import { NextRequest } from 'next/server';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export function extractResourceAndAction(pathname: string, method: string) {
  // /api/jobs/123 -> 'jobs'
  const parts = pathname.split('/').filter(Boolean);

  // Handle dynamic routes: /api/jobs/[id] -> 'jobs'
  let resource = parts[2] || 'unknown';

  // Clean resource name (remove [id] if present)
  resource = resource.replace(/\[.*\]/, '').replace(/\/$/, '');

  let action: 'create' | 'read' | 'update' | 'delete' | 'approve' = 'read';
  if (method === 'POST') action = 'create';
  if (method === 'PATCH' || method === 'PUT') action = 'update';
  if (method === 'DELETE') action = 'delete';

  return { resource: resource as any, action };
}

export function getAuthUserFromHeaders(request: NextRequest): AuthUser | null {
  const userId = request.headers.get('x-user-id');
  const userName = request.headers.get('x-user-name');
  const userEmail = request.headers.get('x-user-email');
  const userRole = request.headers.get('x-user-role');

  if (!userId || !userRole) return null;

  return {
    id: parseInt(userId),
    name: userName || 'unknown',
    email: userEmail || '',
    role: userRole,
  };
}
