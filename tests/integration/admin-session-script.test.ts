import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../packages/server/src/app.js';
import { createDb } from '../../packages/server/src/db/connection.js';
import { openLocalAdminSession } from '../../scripts/admin-session.js';

describe('pnpm run admin:session', () => {
  let dir: string | null = null;

  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = null;
  });

  it('prints a cookie that opens the admin of the local database', async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanakenno-admin-session-'));
    const file = path.join(dir, 'dev.db');
    const cookie = await openLocalAdminSession({ DB_PATH: file });

    const db = await createDb(file);
    try {
      const app = createApp(db);
      const open = (headers: Record<string, string>) =>
        app.request('/api/admin/achievements', { headers });
      expect((await open({ Cookie: cookie })).status).toBe(200);
      expect((await open({})).status).toBe(401);
    } finally {
      await db.destroy();
    }
  });

  it.each([{ TURSO_DATABASE_URL: 'libsql://prod.example' }, { NODE_ENV: 'production' }])(
    'refuses to run with %o',
    async (env) => {
      await expect(openLocalAdminSession({ DB_PATH: ':memory:', ...env })).rejects.toThrow(
        /local development database/,
      );
    },
  );
});
