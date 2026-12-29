import type { Kysely } from 'kysely';
import type { Database } from '../../packages/server/src/db/schema.js';
import { SESSION_COOKIE } from '../../packages/server/src/features/admin-auth/admin-auth.middleware.js';
import {
  createAdminSession,
  ensureAdmin,
} from '../../packages/server/src/features/admin-auth/admin-auth.queries.js';

/** Open an admin session directly in the database, as a finished Google sign-in does. */
export async function signInAdmin(db: Kysely<Database>) {
  const { sessionId, csrfToken } = await createAdminSession(db, await ensureAdmin(db));
  return { sessionCookie: `${SESSION_COOKIE}=${sessionId}`, csrfToken };
}
