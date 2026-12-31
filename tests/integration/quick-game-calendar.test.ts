import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DailyQuickGameSchema, type AdminQuickGame, type DailyQuickGame } from '@sanakenno/shared';
import {
  DEFAULT_SEED_WORDS,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { BASE_QUICK_GAMES } from '../../packages/server/src/features/quick-game/quick-game-base.js';
import {
  drawQuickGame,
  isSuitable,
} from '../../packages/server/src/features/quick-game/quick-game-generator.js';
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
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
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
    expect(game).toMatchObject({ number: 10, date: '2027-01-10' });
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
    expect(await (await play()).json()).toMatchObject({ number: 11, date: '2027-01-11' });
  });

  it('numbers the games from 31 December 2026, which is #0', async () => {
    at('2026-12-31');
    const zero = (await (await play()).json()) as DailyQuickGame;
    expect(DailyQuickGameSchema.parse(zero)).toMatchObject({ number: 0, date: '2026-12-31' });
    vi.setSystemTime(new Date('2026-12-31T21:59:59Z'));
    expect(await (await play()).json()).toEqual(zero);
    // Midnight in Helsinki
    vi.setSystemTime(new Date('2026-12-31T22:00:00Z'));
    const one = (await (await play()).json()) as DailyQuickGame;
    expect(one).toMatchObject({ number: 1, date: '2027-01-01' });
    expect(one.letters).not.toEqual(zero.letters);
    expect((await listDays(3, '2026-12-31')).map((game) => game.number)).toEqual([0, 1, 2]);
  });

  it('fills a long gap with one game for every day', async () => {
    await play();
    at('2027-04-01');
    const today = (await (await play()).json()) as DailyQuickGame;
    expect(today.number).toBe(91);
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
    vi.stubEnv('QUICK_GAME_OPEN', 'false');
    expect((await play()).status).toBe(403);
    expect(await (await admin()).json()).toEqual({ open: false, games: [] });
  });

  it('gives earlier days only with the supporter features', async () => {
    await play();
    at('2027-01-11');
    expect((await play('2027-01-10')).status).toBe(200);
    vi.stubEnv('SUPPORTER_PREVIEW', '');
    expect((await play('2027-01-10')).status).toBe(403);
    expect((await play('2027-01-11')).status).toBe(200);
    expect((await play()).status).toBe(200);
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

  it('uses the curated games first, in their order, and draws the rest', async () => {
    const free = {
      blockedWords: [],
      extraWords: [],
      mainLetters: [],
      usedLetters: new Set<string>(),
      replacedLetters: new Set<string>(),
    };
    expect(BASE_QUICK_GAMES).toHaveLength(60);
    expect(new Set(BASE_QUICK_GAMES.map((game) => game.letters)).size).toBe(60);
    for (const game of BASE_QUICK_GAMES) {
      expect(game.letters.split(',')).toContain(game.center);
      expect(isSuitable(game, free)).toBe(true);
    }

    const mainLetters = await getMainLettersByDate(harness.db);
    const left = [...BASE_QUICK_GAMES];
    for (const day of await listDays(60)) {
      const next = left.findIndex((game) =>
        isSuitable(game, { ...free, mainLetters: mainLetters(day.date) }),
      );
      const letters = day.letters.join(',');
      if (next < 0) expect(left.map((game) => game.letters)).not.toContain(letters);
      else expect({ letters, center: day.center }).toEqual(left.splice(next, 1)[0]);
    }
  });

  it('never uses the letters of a replaced game again', async () => {
    const letters = async (days: number) =>
      (await listDays(days)).map((game) => game.letters.join(','));
    const [, redrawn, edited, recentred] = await letters(4);
    expect((await admin('/2027-01-11/redraw', 'POST')).status).toBe(200);
    const own = { letters: 'aikls', center: 'k', force: true };
    expect((await admin('/2027-01-12', 'PUT', own)).status).toBe(200);
    const center = recentred!.split(',')[0]!;
    const same = { letters: recentred!, center, force: true };
    expect((await admin('/2027-01-13', 'PUT', same)).status).toBe(200);

    // The rest of the calendar is filled again, with every curated game free but those in use
    await harness.db.deleteFrom('quick_games').where('date', '>', '2027-01-12').execute();
    const all = await letters(60);
    expect(all).not.toContain(redrawn);
    expect(all).not.toContain(edited);
    expect(all).toContain(recentred);
  });

  it('draws another day’s letters when nothing else is left, but never replaced ones', () => {
    const words = ['sakila', 'kala', 'lasi', 'aika'];
    for (let i = 4; i < 24; i += 1) words.push('sakila' + 'a'.repeat(i));
    setWordlist(new Set(words));
    const letters = 'a,i,k,l,s';
    const rules = {
      blockedWords: [],
      extraWords: [],
      mainLetters: [],
      usedLetters: new Set([letters]),
      replacedLetters: new Set<string>(),
    };
    expect(drawQuickGame(rules)?.letters).toBe(letters);
    expect(drawQuickGame({ ...rules, replacedLetters: new Set([letters]) })).toBeNull();
  });

  it('skips a curated game that blocked words have made too small', async () => {
    const [first] = await listDays(1);
    await harness.db.deleteFrom('quick_games').execute();
    const words = first!.words.slice(0, first!.words.length - 19).map((word) => ({ word }));
    await harness.db.insertInto('blocked_words').values(words).execute();
    expect((await listDays(1))[0]!.letters).not.toEqual(first!.letters);
  });

  it('sends a game to another day, by trading places or by moving the days between', async () => {
    const order = async () =>
      (await listDays(6)).map((game) => game.letters.join('') + game.center);
    const move = (date: string, to: string, mode: string) =>
      admin(`/${date}/move`, 'POST', { to, mode });
    const [a, b, c, d, e, f] = await order();

    expect((await move('2027-01-12', '2027-01-15', 'swap')).status).toBe(200);
    expect(await order()).toEqual([a, b, f, d, e, c]);
    expect((await move('2027-01-15', '2027-01-12', 'swap')).status).toBe(200);
    expect((await move('2027-01-11', '2027-01-14', 'insert')).status).toBe(200);
    expect(await order()).toEqual([a, c, d, e, b, f]);
    expect((await move('2027-01-14', '2027-01-11', 'insert')).status).toBe(200);
    expect(await order()).toEqual([a, b, c, d, e, f]);

    // Today's game stays, and a day has to be in the calendar
    expect((await move('2027-01-12', '2027-01-10', 'insert')).status).toBe(409);
    expect((await move('2027-01-10', '2027-01-12', 'swap')).status).toBe(409);
    expect((await move('2027-01-12', '2028-01-01', 'insert')).status).toBe(404);
    expect((await move('2027-01-12', '2027-01-12', 'swap')).status).toBe(404);
    expect((await move('2027-01-12', '2027-01-13', 'toss')).status).toBe(400);
    expect(await order()).toEqual([a, b, c, d, e, f]);

    // The moved game is what players get when its day arrives
    await move('2027-01-15', '2027-01-11', 'swap');
    at('2027-01-11');
    const game = (await (await play()).json()) as DailyQuickGame;
    expect([...game.letters].sort().join('') + game.center).toBe(f);
  });

  it('fills 50 days ahead, and never more than 60', async () => {
    const lastDate = async () =>
      (
        await harness.db
          .selectFrom('quick_games')
          .select((eb) => eb.fn.max('date').as('last'))
          .executeTakeFirstOrThrow()
      ).last;
    await listDays(14);
    expect(await lastDate()).toBe('2027-03-01');
    expect(await listDays(14, '2099-01-01')).toEqual([]);
    expect(await lastDate()).toBe('2027-03-11');
  });

  it('needs an admin session, and a CSRF token for changes', async () => {
    expect((await harness.app.request('/api/admin/quick-games')).status).toBe(401);
    delete headers['X-CSRF-Token'];
    expect((await admin('/2027-01-12/redraw', 'POST')).status).toBe(403);
    const move = { to: '2027-01-13', mode: 'swap' };
    expect((await admin('/2027-01-12/move', 'POST', move)).status).toBe(403);
  });
});
