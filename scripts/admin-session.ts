/**
 * Open an admin session in the local development database, where Google sign-in needs extra setup.
 *
 * Usage: pnpm run admin:session
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkpointAndDestroyDb, initDb } from '../packages/server/src/db/connection.js';
import { SESSION_COOKIE } from '../packages/server/src/features/admin-auth/admin-auth.middleware.js';
import {
  createAdminSession,
  ensureAdmin,
} from '../packages/server/src/features/admin-auth/admin-auth.queries.js';

const DEV_DB_PATH = path.resolve(import.meta.dirname, '../packages/server/sanakenno.dev.db');

/** Add a session to the local SQLite database and return its cookie as `name=value`. */
export async function openLocalAdminSession(env: NodeJS.ProcessEnv = process.env): Promise<string> {
  if (env.TURSO_DATABASE_URL || env.NODE_ENV === 'production') {
    throw new Error('admin:session works only with a local development database.');
  }

  const { db, engine } = await initDb({ DB_PATH: env.DB_PATH || DEV_DB_PATH });
  try {
    const { sessionId } = await createAdminSession(db, await ensureAdmin(db));
    return `${SESSION_COOKIE}=${sessionId}`;
  } finally {
    await checkpointAndDestroyDb(db, engine);
  }
}

const isMain =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const cookie = await openLocalAdminSession();
  console.log('Run this in the browser console on http://localhost:5173, then open /#/admin:\n');
  console.log(`document.cookie = '${cookie}; path=/; SameSite=Strict'`);
}
