import type { DailyQuickGame, ExtraWordsSync } from '@sanakenno/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setBonusWordlist } from '../../packages/server/src/features/puzzle/bonus-wordlist.js';
import {
  DEFAULT_SEED_WORDS,
  hashWord,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';

const at = (date: string) => vi.setSystemTime(new Date(`${date}T10:00:00Z`));

describe('Extra words of Pikakenno (Spec 113)', () => {
  let harness: TestHarness;
  let game: DailyQuickGame;
  /** Made-up words: one fits the day's letters, one lacks the center and one has another letter. */
  let fits: string;
  let noCenter: string;
  let otherLetter: string;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    at('2027-01-10');
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
    vi.stubEnv('APP_ENV', '');
    loadWordlist();
    setBonusWordlist([]);
    harness = await createTestHarness();
    await harness.seed();
    game = (await (await harness.app.request('/api/quick-game')).json()) as DailyQuickGame;
    fits = game.center.repeat(9);
    noCenter = game.letters.find((letter) => letter !== game.center)!.repeat(9);
    otherLetter = `${fits}${[...'aeiklnst'].find((letter) => !game.letters.includes(letter))}`;
    await harness.db
      .insertInto('word_decisions')
      .values(
        [fits, noCenter, otherLetter, game.words[0]!].map((word) => ({
          word,
          decision: 'bonus' as const,
        })),
      )
      .execute();
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    setWordlist(DEFAULT_SEED_WORDS);
    setBonusWordlist([]);
    await harness.destroy();
  });

  const hashes = (number: number | string) =>
    harness.app.request(`/api/supporter/quick-bonus-words/${number}`);
  const newPlayer = async () => {
    const res = await harness.app.request('/api/player/auth/init', { method: 'POST' });
    const { token } = (await res.json()) as { token: string };
    return async (puzzles: ExtraWordsSync['puzzles']) => {
      const answer = await harness.app.request('/api/player/sync/extra-words', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ puzzles }),
      });
      return ((await answer.json()) as ExtraWordsSync).puzzles;
    };
  };

  it('gives the hashes of words that fit the day and are not its own', async () => {
    const res = await hashes(10);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ puzzle_number: 10, word_hashes: [hashWord(fits)] });

    await harness.db.insertInto('blocked_words').values({ word: fits }).execute();
    expect(await (await hashes(10)).json()).toEqual({ puzzle_number: 10, word_hashes: [] });
  });

  it('works for game #0 of 31 December 2026', async () => {
    await harness.db.deleteFrom('quick_games').execute();
    at('2026-12-31');
    game = (await (await harness.app.request('/api/quick-game')).json()) as DailyQuickGame;
    expect(game.number).toBe(0);
    fits = game.center.repeat(8);
    await harness.db
      .insertInto('word_decisions')
      .values({ word: fits, decision: 'bonus' })
      .execute();
    const { word_hashes: found } = (await (await hashes(0)).json()) as { word_hashes: string[] };
    expect(found).toContain(hashWord(fits));
    const day = { game: 'pikakenno' as const, puzzle_number: 0, words: [fits] };
    expect(await (await newPlayer())([day])).toEqual([day]);
  });

  it('refuses days that have not arrived, bad numbers, and a closed game or lock', async () => {
    expect((await hashes(11)).status).toBe(404);
    expect((await hashes(0)).status).toBe(404);
    expect((await hashes('1x')).status).toBe(400);
    at('2027-01-11');
    expect((await hashes(11)).status).toBe(200);
    vi.stubEnv('QUICK_GAME_OPEN', 'false');
    expect((await hashes(10)).status).toBe(403);
    vi.stubEnv('QUICK_GAME_OPEN', 'true');
    vi.stubEnv('SUPPORTER_PREVIEW', '');
    expect((await hashes(10)).status).toBe(403);
  });

  it('saves the words of a day that has arrived, apart from those of Sanakenno', async () => {
    const sync = await newPlayer();
    const words = [fits, noCenter, otherLetter, game.words[0]!];
    const day = { game: 'pikakenno' as const, puzzle_number: 10, words: [fits] };
    expect(
      await sync([
        { ...day, words },
        { ...day, puzzle_number: 11 },
      ]),
    ).toEqual([day]);

    vi.stubEnv('QUICK_GAME_OPEN', 'false');
    const other = await newPlayer();
    expect(await other([day])).toEqual([]);
    const rows = await harness.db.selectFrom('player_extra_words').select('game').execute();
    expect(rows).toEqual([{ game: 'pikakenno' }]);
  });

  it('serves bundled bonus words for Pikakenno unless blocked or rejected', async () => {
    await harness.db.deleteFrom('word_decisions').execute();
    const altFits = game.center.repeat(10);
    setBonusWordlist([fits, altFits]);
    await harness.db.insertInto('blocked_words').values({ word: altFits }).execute();

    const res = await hashes(10);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ puzzle_number: 10, word_hashes: [hashWord(fits)] });

    await harness.db
      .insertInto('word_decisions')
      .values({ word: fits, decision: 'rejected' })
      .execute();
    expect(await (await hashes(10)).json()).toEqual({ puzzle_number: 10, word_hashes: [] });
  });
});
