import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sql, type Kysely } from 'kysely';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrationsAsync } from '../../packages/server/src/db/async-migrations.js';
import { initDb } from '../../packages/server/src/db/connection.js';
import type { Database } from '../../packages/server/src/db/schema.js';

async function adminColumns(db: Kysely<Database>): Promise<string[]> {
  const info = await sql<{ name: string }>`PRAGMA table_info(admins)`.execute(db);
  return info.rows.map((row) => row.name);
}

/** Take a new database back to the state before 0016, with an admin who signed in by password. */
async function restorePasswordAdmin(db: Kysely<Database>): Promise<void> {
  for (const statement of [
    `DROP TABLE admins`,
    `CREATE TABLE admins (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `INSERT INTO admins (id, username, password_hash) VALUES (7, 'konsta', 'old-hash')`,
    `INSERT INTO sessions (id, admin_id, csrf_token, expires_at)
      VALUES ('old-session', 7, 'token', '2099-01-01T00:00:00.000Z')`,
    `INSERT INTO admin_log (admin_id, action) VALUES (7, 'login')`,
    `INSERT INTO players (id, player_key_hash) VALUES (1, 'key-hash')`,
    `INSERT INTO player_sessions (id, player_id, expires_at)
      VALUES ('player-session', 1, '2099-01-01T00:00:00.000Z')`,
    `DELETE FROM schema_migrations WHERE version = '0016-remove-admin-passwords'`,
  ]) {
    await sql.raw(statement).execute(db);
  }
}

describe('Migration 0016: remove admin passwords', () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
  });

  it.each(['kysely-sqlite', 'kysely-libsql'] as const)(
    'ends admin sessions and drops the hash, keeping the admin, log and players (%s)',
    async (expectedEngine) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanakenno-0016-'));
      dirs.push(dir);
      const file = path.join(dir, 'test.db');
      const { db, engine } = await initDb(
        expectedEngine === 'kysely-libsql'
          ? { TURSO_DATABASE_URL: `file:${file}` }
          : { DB_PATH: file },
      );
      try {
        expect(engine).toBe(expectedEngine);
        const freshColumns = await adminColumns(db);
        expect(freshColumns).not.toContain('password_hash');

        await restorePasswordAdmin(db);
        expect(await adminColumns(db)).toContain('password_hash');

        expect(await runMigrationsAsync(db)).toBe(true);

        expect(await adminColumns(db)).toEqual(freshColumns);
        expect(await db.selectFrom('sessions').selectAll().execute()).toEqual([]);
        const admins = await db.selectFrom('admins').select(['id', 'username']).execute();
        expect(admins).toEqual([{ id: 7, username: 'konsta' }]);
        expect(await db.selectFrom('admin_log').select('admin_id').execute()).toEqual([
          { admin_id: 7 },
        ]);
        expect(await db.selectFrom('player_sessions').select('id').execute()).toEqual([
          { id: 'player-session' },
        ]);
      } finally {
        await db.destroy();
      }
    },
  );
});
