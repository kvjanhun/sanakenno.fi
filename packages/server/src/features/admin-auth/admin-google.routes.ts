import { zValidator } from '@hono/zod-validator';
import { AdminGoogleCallbackQuerySchema } from '@sanakenno/shared';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Kysely } from 'kysely';
import { runImmediateTransactionWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import { extractRequestHost } from '../../lib/request-host.js';
import { getClientIp, SlidingWindowRateLimiter } from '../player-auth/rate-limiter.js';
import { readAdminGoogleConfig } from './admin-google-config.js';
import { setSessionCookie } from './admin-auth.middleware.js';
import {
  cleanupExpiredAdminSessions,
  createAdminSession,
  ensureAdmin,
  insertAdminLog,
} from './admin-auth.queries.js';
import {
  buildAuthorizationUrl,
  createGoogleFlow,
  parseGoogleFlow,
  serializeGoogleFlow,
  verifyGoogleSignIn,
} from './google-oidc.js';

const FLOW_COOKIE = 'sanakenno_google_flow';
const ADMIN_PATH = '/#/admin';

const googleLimiter = new SlidingWindowRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 20 });

type LoginError = 'denied' | 'cancelled' | 'busy' | 'failed';

export function resetGoogleRateLimit(): void {
  googleLimiter.reset();
}

/** `Lax`, because a `Strict` cookie is not sent when Google redirects back. */
function flowCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Lax',
    path: '/api/auth/google',
  } as const;
}

function requestHost(c: Context): string {
  return (
    extractRequestHost(c.req.header('x-forwarded-host')) ||
    extractRequestHost(c.req.header('host')) ||
    new URL(c.req.url).hostname
  );
}

function refuse(c: Context, code: LoginError, reason: string) {
  console.warn(JSON.stringify({ level: 'warn', message: 'Admin sign-in refused', reason }));
  return c.redirect(`${ADMIN_PATH}?login_error=${code}`, 302);
}

async function openAdminSession(db: Kysely<Database>): Promise<string> {
  return runImmediateTransactionWithRetry(db, async (trx) => {
    await cleanupExpiredAdminSessions(trx);
    const adminId = await ensureAdmin(trx);
    const { sessionId } = await createAdminSession(trx, adminId);
    await insertAdminLog(trx, adminId, 'login', 'google');
    return sessionId;
  });
}

export function createAdminGoogleRoutes(db: Kysely<Database>) {
  return new Hono()
    .use('*', async (c, next) => {
      if (!googleLimiter.isAllowed(getClientIp(c))) return refuse(c, 'busy', 'too many requests');
      return next();
    })
    .get('/start', (c) => {
      const config = readAdminGoogleConfig();
      if (!config) return refuse(c, 'failed', 'Google settings are missing');
      if (requestHost(c) !== new URL(config.origin).hostname) {
        return c.redirect(`${config.origin}${ADMIN_PATH}`, 302);
      }

      const flow = createGoogleFlow();
      setCookie(c, FLOW_COOKIE, serializeGoogleFlow(flow), {
        ...flowCookieOptions(),
        maxAge: 10 * 60,
      });
      return c.redirect(buildAuthorizationUrl(config, flow), 302);
    })
    .get(
      '/callback',
      zValidator('query', AdminGoogleCallbackQuerySchema, (result, c) => {
        if (result.success) return;
        deleteCookie(c, FLOW_COOKIE, flowCookieOptions());
        return refuse(c, 'failed', 'invalid callback');
      }),
      async (c) => {
        const flow = parseGoogleFlow(getCookie(c, FLOW_COOKIE));
        deleteCookie(c, FLOW_COOKIE, flowCookieOptions());

        const config = readAdminGoogleConfig();
        if (!config) return refuse(c, 'failed', 'Google settings are missing');

        const query = c.req.valid('query');
        if (!flow || query.state !== flow.state) return refuse(c, 'failed', 'wrong state');
        if (query.error === 'access_denied') return refuse(c, 'cancelled', 'cancelled');
        if (!query.code) return refuse(c, 'failed', 'no code from Google');

        const result = await verifyGoogleSignIn(config, flow, query.code);
        if (result.outcome !== 'allowed') return refuse(c, result.outcome, result.reason);

        try {
          setSessionCookie(c, await openAdminSession(db));
        } catch {
          return refuse(c, 'failed', 'could not store the session');
        }
        return c.redirect(ADMIN_PATH, 302);
      },
    );
}
