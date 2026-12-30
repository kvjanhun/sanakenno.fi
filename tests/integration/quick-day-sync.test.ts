import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  quickGameTotalMs,
  countQuickPangrams,
  recalcScore,
  type AdminQuickStatsDay,
  type DailyQuickGame,
  type QuickDay,
  type SyncPayload,
} from '@sanakenno/shared';
import {
  DEFAULT_SEED_WORDS,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

const NOW = Date.parse('2027-01-10T10:00:00Z');

describe('Days of Pikakenno (Specs 109 and 115)', () => {
  let harness: TestHarness;
  let game: DailyQuickGame;

  const request = async <T>(path: string, token: string | null, body?: unknown) => {
    const res = await harness.app.request(path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, json: (await res.json()) as T };
  };
  const createPlayer = async () =>
    (await request<{ token: string; player_key: string }>('/api/player/auth/init', null, {})).json;
  const send = (token: string, day: QuickDay) =>
    request<{ day: QuickDay }>('/api/player/sync/quick-day', token, day);
  const saved = async (token: string) =>
    (await request<SyncPayload>('/api/player/sync', token)).json.quick_days;
  const attempt = (words: number, over: Partial<QuickDay> = {}): QuickDay => {
    const found = game.words.slice(0, words);
    return {
      date: game.date,
      number: game.number,
      found,
      score: recalcScore(found, game.letters),
      max_score: game.max_score,
      word_count: game.words.length,
      elapsed_ms: 20_000,
      played_on: game.date,
      finished_at: null,
      tries: 1,
      revealed_at: null,
      most_words: words,
      most_pangrams: countQuickPangrams(found),
      longest_ms: 20_000,
      ...over,
    };
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    vi.stubEnv('APP_ENV', '');
    loadWordlist();
    harness = await createTestHarness();
    await harness.seed();
    game = (await request<DailyQuickGame>('/api/quick-game', null)).json;
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    setWordlist(DEFAULT_SEED_WORDS);
    await harness.destroy();
  });

  it('combines tries, the best run and the reveal in whichever order they arrive', async () => {
    const small = attempt(1, { finished_at: NOW - 5000, tries: 3 });
    const revealed = { ...small, revealed_at: NOW - 3000 };
    const best = attempt(5, { finished_at: NOW - 1000, tries: 2 });
    const other = attempt(3, { finished_at: NOW - 2000, tries: 4 });
    for (const order of [
      [small, revealed, best, other],
      [best, other, revealed, small],
      [other, best, small, revealed],
      [revealed, small, other, best],
    ]) {
      const { token } = await createPlayer();
      for (const day of order) await send(token, day);
      expect(await saved(token)).toEqual([{ ...best, tries: 4, revealed_at: NOW - 3000 }]);
    }
  });

  it('keeps a reveal older than the best run, so that the device does not send it again', async () => {
    const { token } = await createPlayer();
    const day = attempt(5, { finished_at: NOW - 1000, revealed_at: NOW - 3000 });
    expect((await send(token, day)).json.day).toEqual(day);
  });

  it('keeps the most words and time of any run beside the best one', async () => {
    const { token } = await createPlayer();
    const many = attempt(4, { finished_at: NOW - 5000, most_words: 9, longest_ms: 50_000 });
    await send(token, many);
    const best = attempt(6, { finished_at: NOW - 1000, most_words: 1 });
    await send(token, best);
    expect((await saved(token))![0]).toMatchObject({
      score: best.score,
      elapsed_ms: 20_000,
      most_words: 9,
      longest_ms: 50_000,
    });
  });

  it('knows a day whose first try is running, and no reveal before a run has ended', async () => {
    const { token } = await createPlayer();
    const { json } = await send(token, attempt(4, { revealed_at: NOW }));
    expect(json.day).toEqual(attempt(0, { elapsed_ms: 0, longest_ms: 0 }));
  });

  it('corrects words, points, time and dates that can not be true', async () => {
    const { token } = await createPlayer();
    const { json } = await send(
      token,
      attempt(2, {
        found: [game.words[0]!, 'xyzzy', game.words[0]!, game.words[1]!],
        score: 999,
        max_score: 1,
        word_count: 1,
        number: 77,
        elapsed_ms: 9_999_999,
        most_words: 9999,
        most_pangrams: 9999,
        longest_ms: 99_999_999,
        played_on: '2020-01-01',
        finished_at: NOW + 1_000_000,
        revealed_at: NOW - 1_000_000,
      }),
    );
    expect(json.day).toEqual(
      attempt(2, {
        elapsed_ms: quickGameTotalMs(game.words.slice(0, 2), game.letters),
        finished_at: NOW,
        revealed_at: NOW - 1_000_000,
        // An earlier run may have had them all
        most_words: game.words.length,
        most_pangrams: countQuickPangrams(game.words),
        longest_ms: quickGameTotalMs(game.words, game.letters),
      }),
    );
    const other = await createPlayer();
    const future = attempt(2, { finished_at: NOW - 1000, revealed_at: NOW + 1_000_000 });
    expect((await send(other.token, future)).json.day.revealed_at).toBe(NOW);
  });

  it('refuses days without a game, and a request without a session', async () => {
    const { token } = await createPlayer();
    expect((await send(token, attempt(1, { date: '2027-01-11' }))).status).toBe(404);
    expect((await send(token, attempt(1, { date: '2026-12-01' }))).status).toBe(404);
    expect((await send('wrong', attempt(1))).status).toBe(401);
    expect(await saved(token)).toEqual([]);
  });

  it('merges the tries of a device that is paired, and still works for older clients', async () => {
    const player = await createPlayer();
    const first = attempt(1, { finished_at: NOW - 5000 });
    await send(player.token, first);
    const pair = (body: object) =>
      request<SyncPayload>('/api/player/auth/transfer/use', null, {
        token: player.player_key,
        ...body,
      });
    const paired = await pair({
      quick_days: [attempt(0, { finished_at: NOW - 1000 }), attempt(1, { date: '2026-12-01' })],
    });
    expect(paired.status).toBe(200);
    expect(paired.json.quick_days).toEqual([first]);
    expect((await pair({})).json.quick_days).toEqual([first]);
  });

  it('gives the admin the numbers of each day', async () => {
    const all = game.words.length;
    for (const day of [
      attempt(all, { finished_at: NOW, elapsed_ms: 60_000, tries: 4 }),
      attempt(0, { finished_at: NOW, elapsed_ms: 60_000 }),
      attempt(3),
    ]) {
      await send((await createPlayer()).token, day);
    }
    const path = '/api/admin/quick-games/stats?days=7';
    expect((await harness.app.request(path)).status).toBe(401);
    const session = await signInAdmin(harness.db);
    const res = await harness.app.request(path, { headers: { Cookie: session.sessionCookie } });
    expect(((await res.json()) as { days: AdminQuickStatsDay[] }).days).toEqual([
      {
        date: game.date,
        number: 1,
        started: 3,
        finished: 2,
        full: 1,
        average_result: 50,
        average_words: all / 2,
        average_ms: 60_000,
        average_tries: 2.5,
      },
    ]);
  });
});
