// @vitest-environment jsdom
import { AUTH_TOKEN_STORAGE_KEY, type SyncPayload } from '@sanakenno/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPlayerAuthRateLimits } from '../../packages/server/src/features/player-auth/player-auth.middleware.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import {
  loadFromStorage,
  loadStoredToken,
  puzzleStateKey,
  saveToStorage,
  STATS_STORAGE_KEY,
} from '../../packages/web/src/features/gameplay/storage.js';
import { resetInFlightPlayerInit } from '../../packages/web/src/features/player-sync/player-init.js';
import { PLAYER_KEY_STORAGE_KEY } from '../../packages/web/src/features/player-sync/sync-reconcile.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';

/** The real store in this browser talks to the real server app; another device is plain requests. */
describe('Device keys: a paired device keeps its player', () => {
  let harness: TestHarness;
  /** Runs before a request reaches the server. A returned response replaces the server's. */
  let intercept: (path: string) => Promise<Response | void> | Response | void;

  const post = (path: string, token?: string, json: unknown = {}) =>
    harness.app.request(`/api/player${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(json),
    });

  async function createOtherDevice() {
    const res = await post('/auth/init');
    return (await res.json()) as { player_id: number; player_key: string; token: string };
  }

  async function createTicket(token: string) {
    return (await (await post('/auth/transfer/ticket', token)).json()) as {
      ticket: string;
      code: string;
    };
  }

  const storedKey = () => loadStoredToken(PLAYER_KEY_STORAGE_KEY);
  const store = () => useAuthStore.getState();
  const countPlayers = async () =>
    (await harness.db.selectFrom('players').select('id').execute()).length;
  const startApp = async () => {
    useAuthStore.setState(useAuthStore.getInitialState());
    await store().initialize();
  };
  const expireSessions = () =>
    harness.db
      .updateTable('player_sessions')
      .set({ expires_at: '2020-01-01T00:00:00.000Z' })
      .execute();

  beforeEach(async () => {
    resetPlayerAuthRateLimits();
    resetInFlightPlayerInit();
    window.localStorage.clear();
    useAuthStore.setState(useAuthStore.getInitialState());
    harness = await createTestHarness();
    await harness.seed();
    intercept = () => undefined;
    vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      return (await intercept(url.pathname)) ?? harness.app.request(url.toString(), init);
    });
    saveToStorage(STATS_STORAGE_KEY, {
      version: 1,
      records: [
        {
          puzzle_number: 1,
          date: '2026-04-10',
          best_rank: 'Hyvä',
          best_score: 3,
          max_score: 100,
          words_found: 1,
          hints_used: 0,
          elapsed_ms: 1000,
        },
      ],
    });
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await harness.destroy();
  });

  it.each(['code', 'ticket'] as const)(
    'keeps its player after the session expires when paired by %s',
    async (kind) => {
      const other = await createOtherDevice();
      await store().useTransfer((await createTicket(other.token))[kind]);
      expect(store().playerId).toBe(other.player_id);

      await expireSessions();
      await startApp();

      expect(store()).toMatchObject({ isLoggedIn: true, playerId: other.player_id });
      expect(await countPlayers()).toBe(1);
    },
  );

  it('sends local progress when pairing and shows the account progress at once', async () => {
    const other = await createOtherDevice();
    const synced = await post('/sync/progress', other.token, {
      puzzle_number: 1,
      date: '2026-04-10',
      found_words: ['kala'],
      score: 1,
      hints_unlocked: [],
      score_before_hints: null,
      max_score: 100,
    });
    expect(synced.status).toBe(200);
    saveToStorage(puzzleStateKey(1), {
      foundWords: ['kana'],
      score: 1,
      hintsUnlocked: [],
      startedAt: 1000,
      totalPausedMs: 0,
      scoreBeforeHints: null,
    });
    // Slot 2 has a stats record but no stored board, so only the stats can carry it.
    saveToStorage(STATS_STORAGE_KEY, {
      version: 1,
      records: [
        {
          puzzle_number: 2,
          date: '2026-04-11',
          best_rank: 'Hyvä',
          best_score: 3,
          max_score: 100,
          words_found: 1,
          hints_used: 0,
          elapsed_ms: 1000,
        },
      ],
    });
    const revision = store().syncRevision;

    await store().useTransfer((await createTicket(other.token)).code);

    const res = await harness.app.request('/api/player/sync', {
      headers: { Authorization: `Bearer ${other.token}` },
    });
    const account = (await res.json()) as SyncPayload;
    const slotOne = account.puzzle_states?.find((s) => s.puzzle_number === 1);
    expect(slotOne?.found_words.sort()).toEqual(['kala', 'kana']);
    expect(account.stats?.records).toContainEqual(expect.objectContaining({ puzzle_number: 2 }));

    const local = loadFromStorage<{ foundWords: string[] }>(puzzleStateKey(1));
    expect(local?.foundWords.sort()).toEqual(['kala', 'kana']);
    expect(store().syncRevision).toBeGreaterThan(revision);
  });

  // Devices paired earlier hold no key, or the ID of the used ticket when paired by link.
  it.each([null, 'f'.repeat(64)])(
    'gives a device paired earlier (stored key: %s) a working key at start, once',
    async (oldKey) => {
      const other = await createOtherDevice();
      saveToStorage(AUTH_TOKEN_STORAGE_KEY, other.token);
      if (oldKey) saveToStorage(PLAYER_KEY_STORAGE_KEY, oldKey);

      await startApp();
      const key = storedKey();
      expect(key).toMatch(/^[0-9a-f]{64}$/);
      expect(key).not.toBe(oldKey);

      const requests: string[] = [];
      intercept = (path) => void requests.push(path);
      await startApp();
      expect(requests).not.toContain('/api/player/auth/device-key');

      await expireSessions();
      await startApp();
      expect(store().playerId).toBe(other.player_id);
      expect(storedKey()).toBe(key);
      expect(await countPlayers()).toBe(1);
    },
  );

  it('keeps a stored key that already works', async () => {
    const other = await createOtherDevice();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, other.token);
    saveToStorage(PLAYER_KEY_STORAGE_KEY, other.player_key);

    await startApp();

    expect(storedKey()).toBe(other.player_key);
    expect(await harness.db.selectFrom('player_keys').selectAll().execute()).toEqual([]);
  });

  it('stays signed in when the key request fails, and gets the key at the next start', async () => {
    const other = await createOtherDevice();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, other.token);
    intercept = (path) => {
      if (path.endsWith('/device-key')) return new Response('{}', { status: 503 });
    };

    await startApp();
    expect(store()).toMatchObject({ isLoggedIn: true, playerId: other.player_id, error: null });
    expect(storedKey()).toBeNull();

    intercept = () => undefined;
    await startApp();
    expect(storedKey()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('does not store a key that arrives after logging out', async () => {
    const other = await createOtherDevice();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, other.token);
    intercept = async (path) => {
      if (!path.endsWith('/device-key')) return;
      const answer = await post('/auth/device-key', other.token);
      await store().logout();
      return answer;
    };

    await startApp();

    expect(storedKey()).toBeNull();
    expect(store().playerKey).toBeNull();
  });

  it('keeps the new key when the device is paired again before the answer arrives', async () => {
    const first = await createOtherDevice();
    const second = await createOtherDevice();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, first.token);
    let pairedKey: string | null = null;
    intercept = async (path) => {
      if (!path.endsWith('/device-key')) return;
      const answer = await post('/auth/device-key', first.token);
      await store().useTransfer((await createTicket(second.token)).code);
      pairedKey = storedKey();
      return answer;
    };

    await startApp();

    expect(pairedKey).toMatch(/^[0-9a-f]{64}$/);
    expect(storedKey()).toBe(pairedKey);
    intercept = () => undefined;
    await expireSessions();
    await startApp();
    expect(store().playerId).toBe(second.player_id);
  });

  it('creates no key for a used or expired ticket', async () => {
    const other = await createOtherDevice();
    const used = await createTicket(other.token);
    expect((await post('/auth/transfer/use', undefined, { token: used.code })).status).toBe(200);
    const expired = await createTicket(other.token);
    await harness.db
      .updateTable('player_transfer_tickets')
      .set({ expires_at: '2020-01-01T00:00:00.000Z' })
      .where('id', '=', expired.ticket)
      .execute();

    for (const { ticket } of [used, expired]) {
      expect((await post('/auth/transfer/use', undefined, { token: ticket })).status).toBe(400);
    }
    expect(await harness.db.selectFrom('player_keys').selectAll().execute()).toHaveLength(1);
  });

  it('removing other devices revokes their sessions, keys and open codes but not this device', async () => {
    const other = await createOtherDevice();
    await store().useTransfer((await createTicket(other.token)).code);
    const oldKey = storedKey();
    const openTicket = await createTicket(other.token);

    await store().rotatePlayerKey();

    expect(store()).toMatchObject({ error: null, sessionCount: 1, isLinked: false });
    expect((await post('/auth/transfer/ticket', other.token)).status).toBe(401);
    for (const token of [other.player_key, oldKey, openTicket.ticket, openTicket.code]) {
      expect((await post('/auth/transfer/use', undefined, { token })).status).toBe(400);
    }

    await expireSessions();
    await startApp();
    expect(store().playerId).toBe(other.player_id);
  });

  it('recovers when the answer to removing other devices is lost', async () => {
    const other = await createOtherDevice();
    await store().useTransfer((await createTicket(other.token)).code);
    intercept = async (path) => {
      if (!path.endsWith('/auth/rotate')) return;
      await post('/auth/rotate', loadStoredToken(AUTH_TOKEN_STORAGE_KEY)!);
      throw new TypeError('Failed to fetch');
    };
    await store().rotatePlayerKey();
    expect(store().error).toBe('Muiden laitteiden poistaminen epäonnistui');

    intercept = () => undefined;
    await startApp();
    await expireSessions();
    await startApp();

    expect(store().playerId).toBe(other.player_id);
    expect(await countPlayers()).toBe(1);
  });
});
