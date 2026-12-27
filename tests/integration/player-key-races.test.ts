import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../packages/server/src/app.js';
import {
  createPlayerIdentity,
  createPlayerSession,
  createTransferTicket,
  findPlayerIdByKey,
  rotatePlayerKeyAndInvalidateOtherSessions,
} from '../../packages/server/src/features/player-auth/player-auth.queries.js';
import { resetPlayerAuthRateLimits } from '../../packages/server/src/features/player-auth/player-auth.middleware.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { writeBeforeFirstTransaction } from './write-before-first-transaction.js';

/** Another write commits after a request passed the session check, before its own transaction. */
describe('Key and ticket requests racing a revocation', () => {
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

  it.each(['key', 'ticket'] as const)('refuses a %s that was just revoked', async (kind) => {
    const player = await createPlayerIdentity(harness.db);
    const { ticket } = await createTransferTicket(harness.db, player.playerId);

    const res = await postRacing(
      '/auth/transfer/use',
      () => rotatePlayerKeyAndInvalidateOtherSessions(harness.db, player.playerId, player.token),
      { token: kind === 'key' ? player.playerKey : ticket },
    );

    expect(res.status).toBe(400);
    const sessions = await harness.db.selectFrom('player_sessions').select('id').execute();
    expect(sessions).toEqual([{ id: player.token }]);
  });
});
