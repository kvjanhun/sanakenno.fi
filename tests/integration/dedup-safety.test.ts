import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { sql, type Kysely } from 'kysely';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../packages/server/src/app.js';
import { checkpointAndDestroyDb, initDb } from '../../packages/server/src/db/connection.js';
import type { Database } from '../../packages/server/src/db/schema.js';
import {
  createDeviceKey,
  createPlayerIdentity,
  createPlayerSession,
} from '../../packages/server/src/features/player-auth/player-auth.queries.js';
import { resetPlayerAuthRateLimits } from '../../packages/server/src/features/player-auth/player-auth.middleware.js';
import { runDeduplication } from '../../scripts/dedup-cloned-players.js';
import { writeBeforeFirstTransaction } from './write-before-first-transaction.js';

const START_MS = 1775941265001;

/** Every row of every table, to prove that nothing changed. */
async function snapshot(db: Kysely<Database>): Promise<string> {
  const tables = await sql<{ name: string }>`
    SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name
  `.execute(db);
  const contents = [];
  for (const { name } of tables.rows) {
    contents.push([name, (await sql`SELECT * FROM ${sql.table(name)}`.execute(db)).rows]);
  }
  return JSON.stringify(contents);
}

describe.each(['sqlite', 'libsql'] as const)('Dedup script safety on %s', (engine) => {
  let dir: string;
  let env: NodeJS.ProcessEnv;
  let db: Kysely<Database>;

  beforeEach(async () => {
    resetPlayerAuthRateLimits();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanakenno-dedup-'));
    const file = path.join(dir, 'test.db');
    env = engine === 'sqlite' ? { DB_PATH: file } : { TURSO_DATABASE_URL: `file:${file}` };
    ({ db } = await initDb(env));
  });

  afterEach(async () => {
    await checkpointAndDestroyDb(db);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function addState(playerId: number, puzzle: number, words: string[], startedAt = 0) {
    await db
      .insertInto('player_puzzle_states')
      .values({
        player_id: playerId,
        puzzle_number: puzzle,
        found_words: JSON.stringify(words),
        started_at: startedAt,
      })
      .execute();
  }

  async function wordsOf(playerId: number): Promise<Record<number, string[]>> {
    const rows = await db
      .selectFrom('player_puzzle_states')
      .select(['puzzle_number', 'found_words'])
      .where('player_id', '=', playerId)
      .execute();
    return Object.fromEntries(
      rows.map((r) => [r.puzzle_number, JSON.parse(r.found_words) as string[]]),
    );
  }

  /** Two clones; the second has more sessions, so it is the one kept. */
  async function createClones() {
    const duplicate = await createPlayerIdentity(db);
    const kept = await createPlayerIdentity(db);
    await createPlayerSession(db, kept.playerId);
    await addState(duplicate.playerId, 1, ['kana'], START_MS);
    await addState(kept.playerId, 1, ['kana', 'kala'], START_MS);
    return { duplicate, kept };
  }

  it('lets the keys and sessions of a deleted player open the kept player', async () => {
    const { duplicate, kept } = await createClones();
    const deviceKey = await createDeviceKey(db, duplicate.playerId);

    const report = await runDeduplication(db, { apply: true });
    expect(report.clusters[0]).toMatchObject({
      canonicalPlayerId: kept.playerId,
      duplicatePlayerIds: [duplicate.playerId],
    });

    const app = createApp(db);
    for (const key of [duplicate.playerKey, deviceKey, kept.playerKey]) {
      const res = await app.request('/api/player/auth/transfer/use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: key }),
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ player_id: kept.playerId });
    }
    const me = await app.request('/api/player/me', {
      headers: { Authorization: `Bearer ${duplicate.token}` },
    });
    expect(await me.json()).toMatchObject({ player_id: kept.playerId });
  });

  it('runs from the command line: a dry run changes nothing, --apply merges', async () => {
    await createClones();
    const run = async (...args: string[]) => {
      const { stdout } = await promisify(execFile)(
        path.resolve('node_modules/.bin/tsx'),
        ['scripts/dedup-cloned-players.ts', ...args],
        { env: { PATH: process.env.PATH, ...env } },
      );
      return JSON.parse(stdout) as Record<string, unknown>;
    };

    const before = await snapshot(db);
    expect(await run()).toMatchObject({
      mode: 'DRY_RUN',
      engine: engine === 'sqlite' ? 'kysely-sqlite' : 'kysely-libsql',
      clusters_found: 1,
    });
    expect(await snapshot(db)).toBe(before);
    expect(await run('--apply')).toMatchObject({ mode: 'APPLY', duplicate_players_removed: 1 });
    expect(await run()).toMatchObject({ clusters_found: 0 });
  }, 30_000);

  it('keeps words and puzzles saved between the scan and the merge', async () => {
    const { duplicate, kept } = await createClones();
    const racing = writeBeforeFirstTransaction(db, async () => {
      for (const [id, words] of [
        [duplicate.playerId, ['kana', 'uusi']],
        [kept.playerId, ['kana', 'kala', 'myös']],
      ] as const) {
        await db
          .updateTable('player_puzzle_states')
          .set({ found_words: JSON.stringify(words) })
          .where('player_id', '=', id)
          .where('puzzle_number', '=', 1)
          .execute();
      }
      await addState(duplicate.playerId, 2, ['duplikaatti']);
      await addState(kept.playerId, 3, ['oma']);
      // The words above no longer contain each other, so a second match keeps the pair confirmed.
      await addState(duplicate.playerId, 4, ['sana'], START_MS + 1);
      await addState(kept.playerId, 4, ['sana'], START_MS + 1);
    });

    await runDeduplication(racing, { apply: true });

    expect(await wordsOf(kept.playerId)).toEqual({
      1: ['kala', 'kana', 'myös', 'uusi'],
      2: ['duplikaatti'],
      3: ['oma'],
      4: ['sana'],
    });
    expect(await wordsOf(duplicate.playerId)).toEqual({});
  });

  it('merges a chain of 12 players, leaves others alone and has nothing to do the second time', async () => {
    const ids: number[] = [];
    for (let i = 0; i < 12; i += 1) ids.push((await createPlayerIdentity(db)).playerId);
    const outsider = (await createPlayerIdentity(db)).playerId;
    await addState(outsider, 1, ['kana'], START_MS + 5);

    const rows = ids.flatMap((id, i) =>
      Array.from({ length: 60 }, (_, p) => ({
        player_id: id,
        puzzle_number: p,
        found_words: JSON.stringify(['yhteinen', `sana${i}`]),
        started_at: START_MS + p,
      })),
    );
    await db.insertInto('player_puzzle_states').values(rows).execute();

    const before = await snapshot(db);
    const dryRun = await runDeduplication(db);
    expect(await snapshot(db)).toBe(before);

    const applied = await runDeduplication(db, { apply: true });
    expect(applied).toEqual({ ...dryRun, applied: true });
    expect(applied).toMatchObject({ duplicatePlayersRemoved: 11, duplicateStatesMerged: 660 });

    const kept = applied.clusters[0]!.canonicalPlayerId;
    const keptWords = await wordsOf(kept);
    expect(Object.keys(keptWords)).toHaveLength(60);
    for (const words of Object.values(keptWords)) expect(words).toHaveLength(13);
    expect(await wordsOf(outsider)).toEqual({ 1: ['kana'] });

    const after = await snapshot(db);
    expect((await runDeduplication(db, { apply: true })).clusters).toEqual([]);
    expect(await snapshot(db)).toBe(after);
  });

  it.each([false, true])(
    'refuses a database without player_keys unchanged (apply: %s)',
    async (apply) => {
      await createClones();
      await sql`DROP TABLE player_keys`.execute(db);
      await sql`DELETE FROM schema_migrations WHERE version = '0015-add-player-keys'`.execute(db);
      const before = await snapshot(db);

      const { db: scriptDb, engine: scriptEngine } = await initDb(env, { migrate: false });
      await expect(runDeduplication(scriptDb, { apply })).rejects.toThrow('player_keys');
      await checkpointAndDestroyDb(scriptDb, scriptEngine);

      expect(await snapshot(db)).toBe(before);
    },
  );

  it('migrates a database at 0014 and keeps its players', async () => {
    const { duplicate } = await createClones();
    await sql`DROP TABLE player_keys`.execute(db);
    await sql`DELETE FROM schema_migrations WHERE version = '0015-add-player-keys'`.execute(db);
    const players = await db.selectFrom('players').selectAll().execute();

    const { db: migrated, engine: migratedEngine } = await initDb(env);
    expect(await migrated.selectFrom('players').selectAll().execute()).toEqual(players);
    await createDeviceKey(migrated, duplicate.playerId);
    expect(await migrated.selectFrom('player_keys').selectAll().execute()).toHaveLength(1);
    await checkpointAndDestroyDb(migrated, migratedEngine);
  });
});
