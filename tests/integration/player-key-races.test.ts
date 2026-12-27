import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../packages/server/src/app.js';
import {
  createPlayerIdentity,
  createPlayerSession,
  createTransferTicket,
  findPlayerIdByKey,
  getTransferTicket,
  rotatePlayerKeyAndInvalidateOtherSessions,
} from '../../packages/server/src/features/player-auth/player-auth.queries.js';
import { resetPlayerAuthRateLimits } from '../../packages/server/src/features/player-auth/player-auth.middleware.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { runDeduplication } from '../../scripts/dedup-cloned-players.js';
import { writeBeforeFirstTransaction } from './write-before-first-transaction.js';

/** Another write commits after a request passed the session check, before its own transaction. */
describe('Key and ticket requests racing a revocation or a merge', () => {
  let harness: TestHarness;

  beforeEach(async () => {
    resetPlayerAuthRateLimits();
    harness = await createTestHarness();
  });

  afterEach(() => harness.destroy());

  const postRacing = (
    path: string,
    race: () => Promise<unknown>,
    json: unknown = {},
    token?: string,
  ) =>
    createApp(writeBeforeFirstTransaction(harness.db, race)).request(`/api/player${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(json),
    });

  /** Two clones with the same progress. The merge keeps the second, which has more sessions. */
  async function createClones() {
    const duplicate = await createPlayerIdentity(harness.db);
    const kept = await createPlayerIdentity(harness.db);
    await createPlayerSession(harness.db, kept.playerId);
    await harness.db
      .insertInto('player_puzzle_states')
      .values(
        [duplicate, kept].map(({ playerId }) => ({
          player_id: playerId,
          puzzle_number: 1,
          found_words: '["kana"]',
          started_at: 1775941265001,
        })),
      )
      .execute();
    return { duplicate, kept };
  }

  it.each([
    ['/auth/rotate', {}],
    ['/auth/device-key', {}],
    ['/auth/transfer/ticket', {}],
    ['/auth/transfer/create', { email: 'pelaaja@example.com' }],
  ])('%s gives a device that was just removed nothing', async (path, json) => {
    const remover = await createPlayerIdentity(harness.db);
    const removed = await createPlayerSession(harness.db, remover.playerId);
    let newKey = '';

    const res = await postRacing(
      path,
      async () => {
        newKey = await rotatePlayerKeyAndInvalidateOtherSessions(
          harness.db,
          remover.playerId,
          remover.token,
        );
      },
      json,
      removed,
    );

    expect(res.status).toBe(401);
    expect(await findPlayerIdByKey(harness.db, newKey)).toBe(remover.playerId);
    const sessions = await harness.db.selectFrom('player_sessions').select('id').execute();
    expect(sessions).toEqual([{ id: remover.token }]);
    for (const table of ['player_keys', 'player_transfer_tickets'] as const) {
      expect(await harness.db.selectFrom(table).selectAll().execute()).toEqual([]);
    }
  });

  it.each(['/auth/rotate', '/auth/device-key'])(
    '%s gives a player merged meanwhile a key to the kept player',
    async (path) => {
      const { duplicate, kept } = await createClones();
      const res = await postRacing(
        path,
        () => runDeduplication(harness.db, { apply: true }),
        {},
        duplicate.token,
      );

      expect(res.status).toBe(200);
      const { player_key } = (await res.json()) as { player_key: string };
      expect(await findPlayerIdByKey(harness.db, player_key)).toBe(kept.playerId);
    },
  );

  it.each(['key', 'ticket'] as const)(
    'redeeming a %s of a player merged meanwhile opens the kept player',
    async (kind) => {
      const { duplicate, kept } = await createClones();
      const { ticket } = await createTransferTicket(harness.db, duplicate.playerId);
      const res = await postRacing(
        '/auth/transfer/use',
        () => runDeduplication(harness.db, { apply: true }),
        { token: kind === 'key' ? duplicate.playerKey : ticket },
      );

      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ player_id: kept.playerId });
      expect((await getTransferTicket(harness.db, ticket))?.used_at === null).toBe(kind === 'key');
    },
  );
});
