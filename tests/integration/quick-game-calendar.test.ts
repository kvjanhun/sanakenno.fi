import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminQuickGame, DailyQuickGame } from '@sanakenno/shared';
import {
  DEFAULT_SEED_WORDS,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { getMainLettersByDate } from '../../packages/server/src/features/quick-game/quick-game.queries.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

const at = (date: string) => vi.setSystemTime(new Date(`${date}T10:00:00Z`));

describe('Daily Pikakenno calendar (Spec 107)', () => {
  let harness: TestHarness;
  let headers: Record<string, string>;

  const play = (date?: string) =>
    harness.app.request(`/api/quick-game${date ? `?date=${date}` : ''}`);
  const admin = (path = '', method = 'GET', body?: unknown) =>
    harness.app.request(`/api/admin/quick-games${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const listDays = async (days: number, start?: string) =>
    (
      (await (await admin(`?days=${days}${start ? `&start=${start}` : ''}`)).json()) as {
        games: AdminQuickGame[];
      }
    ).games;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    at('2027-01-10');
    vi.stubEnv('QUICK_GAME_OPEN', 'true');
    vi.stubEnv('APP_ENV', '');
    loadWordlist();
    harness = await createTestHarness();
    await harness.seed();
    const session = await signInAdmin(harness.db);
    headers = {
      Cookie: session.sessionCookie,
      'X-CSRF-Token': session.csrfToken,
      'Content-Type': 'application/json',
    };
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    setWordlist(DEFAULT_SEED_WORDS);
    await harness.destroy();
  });

  it('keeps the game and the words of a day, even when a word is blocked', async () => {
    const res = await play();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const game = (await res.json()) as DailyQuickGame;
    expect(game).toMatchObject({ number: 1, date: '2027-01-10' });
    expect(game.words.length).toBeGreaterThanOrEqual(20);
    expect(game.max_score).toBeGreaterThan(game.words.length);

    await harness.db.insertInto('blocked_words').values({ word: game.words[0]! }).execute();
    expect(await (await play()).json()).toEqual(game);
    at('2027-01-11');
    expect(await (await play('2027-01-10')).json()).toEqual(game);
  });

  it('gives everyone the same game when the first requests of a day arrive together', async () => {
    const games = await Promise.all(
      Array.from({ length: 6 }, async () => (await play()).json() as Promise<DailyQuickGame>),
    );
    for (const game of games) expect(game).toEqual(games[0]);
    // 23:30 in UTC is already the next day in Helsinki
    vi.setSystemTime(new Date('2027-01-10T23:30:00Z'));
    expect(await (await play()).json()).toMatchObject({ number: 2, date: '2027-01-11' });
  });

  it('fills a long gap with one game for every day', async () => {
    await play();
    at('2027-04-01');
    const today = (await (await play()).json()) as DailyQuickGame;
    expect(today.number).toBe(82);
    expect((await play('2027-02-25')).status).toBe(200);

    const rows = await harness.db.selectFrom('quick_games').select('date').execute();
    const dates = rows.map((row) => row.date).sort();
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates[0]).toBe('2027-01-10');
    const span = (Date.parse(dates.at(-1)!) - Date.parse(dates[0]!)) / 86_400_000 + 1;
    expect(dates).toHaveLength(span);
  });

  it('draws games of the right size, unlike each other and that day’s Sanakenno', async () => {
    const games = await listDays(60);
    expect(games).toHaveLength(60);
    expect(new Set(games.map((game) => game.letters.join(''))).size).toBe(60);
    const mainLetters = await getMainLettersByDate(harness.db);
    for (const game of games) {
      expect(game.words.length).toBeGreaterThanOrEqual(20);
      expect(game.words.length).toBeLessThanOrEqual(45);
      expect(game.pangram_count).toBeGreaterThan(0);
      const main = mainLetters(game.date);
      expect(main).toHaveLength(7);
      expect(game.letters.filter((letter) => main.includes(letter)).length).toBeLessThanOrEqual(2);
    }
  });

  it('refuses future days, days before the first one, and everything when closed', async () => {
    await play();
    expect((await play('2027-01-11')).status).toBe(403);
    expect((await play('2027-01-09')).status).toBe(404);
    expect((await play('huomenna')).status).toBe(400);
    vi.stubEnv('QUICK_GAME_OPEN', '');
    expect((await play()).status).toBe(403);
    expect(await (await admin()).json()).toEqual({ open: false, games: [] });
  });

  it('changes only days after today, and asks before saving an unusual game', async () => {
    await listDays(14);
    const usual = { letters: 'aikls', center: 'k' };
    expect((await admin('/2027-01-10', 'PUT', usual)).status).toBe(409);
    expect((await admin('/2027-01-10/redraw', 'POST')).status).toBe(409);
    expect((await admin('/2027-01-12', 'PUT', { letters: 'aikl', center: 'k' })).status).toBe(400);
    expect((await admin('/2027-01-12', 'PUT', { letters: 'aikls', center: 'o' })).status).toBe(400);

    const asked = await admin('/2027-01-12', 'PUT', usual);
    expect(asked.status).toBe(409);
    expect(await asked.json()).toMatchObject({ requires_force: true });
    expect((await listDays(1, '2027-01-12'))[0]!.letters.join('')).not.toBe('aikls');

    expect((await admin('/2027-01-12', 'PUT', { ...usual, force: true })).status).toBe(200);
    const [saved] = await listDays(1, '2027-01-12');
    expect(saved).toMatchObject({ letters: ['a', 'i', 'k', 'l', 's'], center: 'k' });

    // A word blocked before the day arrives is left out of the game
    await harness.db.insertInto('blocked_words').values({ word: saved!.words[0]! }).execute();
    const [blocked] = await listDays(1, '2027-01-12');
    expect(blocked!.words).toEqual(saved!.words.slice(1));

    expect((await admin('/2027-01-12/redraw', 'POST')).status).toBe(200);
    const [redrawn] = await listDays(1, '2027-01-12');
    expect(redrawn!.letters.join('')).not.toBe('aikls');
  });

  it('fills 30 days ahead, and never more than 60', async () => {
    const lastDate = async () =>
      (
        await harness.db
          .selectFrom('quick_games')
          .select((eb) => eb.fn.max('date').as('last'))
          .executeTakeFirstOrThrow()
      ).last;
    await listDays(14);
    expect(await lastDate()).toBe('2027-02-09');
    expect(await listDays(14, '2099-01-01')).toEqual([]);
    expect(await lastDate()).toBe('2027-03-11');
  });

  it('needs an admin session, and a CSRF token for changes', async () => {
    expect((await harness.app.request('/api/admin/quick-games')).status).toBe(401);
    delete headers['X-CSRF-Token'];
    expect((await admin('/2027-01-12/redraw', 'POST')).status).toBe(403);
  });
});
