import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import type { Session } from 'next-auth';
import type { Permission } from '@/lib/permissions';
import { hasPermission } from '@/lib/permissions';

export async function getSessionOrNull(): Promise<Session | null> {
  return (await auth()) as Session | null;
}

export async function requireSession(): Promise<Session> {
  const session = await getSessionOrNull();
  if (!session?.user) {
    redirect('/login');
  }
  return session;
}

export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await requireSession();
  if (!hasPermission(session.user.role, permission)) {
    const err = new Error(`Forbidden: missing ${permission}`);
    (err as any).status = 403;
    throw err;
  }
  return session;
}

/**
 * Safe assertion for API route handlers. Returns either a session or a Response (with the right status code).
 */
export async function apiAuth(
  permission?: Permission,
): Promise<{ session: Session } | { response: Response }> {
  const session = await getSessionOrNull();
  if (!session?.user) {
    return {
      response: new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    };
  }
  if (permission && !hasPermission(session.user.role, permission)) {
    return {
      response: new Response(JSON.stringify({ error: 'Forbidden', missing: permission }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    };
  }
  return { session };
}
