import { timingSafeEqual } from 'node:crypto';
import type { Context, MiddlewareHandler, Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import { validateAdminSession, type AdminSessionData } from './admin-auth.queries.js';

export const SESSION_COOKIE = 'sanakenno_session';

export type AdminVariables = {
  admin: AdminSessionData;
  sessionId: string;
};

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Strict',
    path: '/',
  } as const;
}

export function setSessionCookie(c: Context, sessionId: string): void {
  setCookie(c, SESSION_COOKIE, sessionId, {
    ...sessionCookieOptions(),
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, sessionCookieOptions());
}

export async function securityHeaders(c: Context, next: Next): Promise<void> {
  await next();
  c.header('Cache-Control', 'no-store');
}

export function requireAdminAuth(
  db: Kysely<Database>,
): MiddlewareHandler<{ Variables: AdminVariables }> {
  return async (c: Context, next: Next) => {
    const sessionId = getCookie(c, SESSION_COOKIE);
    if (!sessionId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const session = await validateAdminSession(db, sessionId);
    if (!session) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    c.set('admin', session);
    c.set('sessionId', sessionId);
    await next();
  };
}

export async function requireCsrf(c: Context, next: Next) {
  const method = c.req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    return next();
  }

  const admin = c.get('admin') as AdminSessionData | undefined;
  if (!admin) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const token = c.req.header('X-CSRF-Token');
  if (!token) {
    return c.json({ error: 'CSRF token required' }, 403);
  }

  const expected = Buffer.from(admin.csrfToken, 'utf-8');
  const received = Buffer.from(token, 'utf-8');

  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return c.json({ error: 'CSRF token mismatch' }, 403);
  }

  return next();
}
