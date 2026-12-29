import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { runSingleWriteWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import {
  clearSessionCookie,
  requireAdminAuth,
  requireCsrf,
  securityHeaders,
  type AdminVariables,
} from './admin-auth.middleware.js';
import { deleteAdminSession } from './admin-auth.queries.js';
import { createAdminGoogleRoutes } from './admin-google.routes.js';

export function createAdminAuthRoutes(db: Kysely<Database>) {
  const authMiddleware = requireAdminAuth(db);

  return new Hono<{ Variables: AdminVariables }>()
    .use('*', securityHeaders)
    .route('/google', createAdminGoogleRoutes(db))
    .post('/logout', authMiddleware, requireCsrf, async (c) => {
      const sessionId = c.get('sessionId');
      await runSingleWriteWithRetry(() => deleteAdminSession(db, sessionId));
      clearSessionCookie(c);
      return c.json({ status: 'ok' as const }, 200);
    })
    .get('/session', authMiddleware, (c) => {
      const admin = c.get('admin');
      return c.json(
        {
          authenticated: true as const,
          username: admin.username,
          csrfToken: admin.csrfToken,
        },
        200,
      );
    });
}
