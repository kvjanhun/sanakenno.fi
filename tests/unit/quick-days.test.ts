import { describe, expect, it } from 'vitest';
import {
  computeQuickStats,
  evaluateQuickAchievements,
  mergeQuickDays,
  newlyReachedTiers,
  type QuickDay,
} from '@sanakenno/shared';

describe('mergeQuickDays', () => {
  const day = (over: Partial<QuickDay>): QuickDay => ({
    date: '2027-01-10',
    number: 12,
    found: [],
    score: 0,
    max_score: 16,
    word_count: 4,
    elapsed_ms: 1000,
    played_on: '2027-01-10',
    finished_at: null,
    ...over,
  });
  it.each([
    ['a finished try over a longer unfinished one', { finished_at: 5 }, { elapsed_ms: 9000 }],
    [
      'the try that ended first, even with fewer points',
      { finished_at: 5 },
      { finished_at: 6, score: 9 },
    ],
    ['the longer of two unfinished tries', { elapsed_ms: 2000 }, { score: 9 }],
  ])('keeps %s', (_, winner, loser) => {
    expect(mergeQuickDays(day(winner), day(loser))).toEqual(day(winner));
    expect(mergeQuickDays(day(loser), day(winner))).toEqual(day(winner));
  });
});

describe('computeQuickStats', () => {
  const day = (date: string, over: Partial<QuickDay> = {}): QuickDay => ({
    date,
    number: 1,
    found: ['aika'],
    score: 1,
    max_score: 10,
    word_count: 4,
    elapsed_ms: 1000,
    played_on: date,
    finished_at: 1,
    ...over,
  });
  it('counts finished tries, and the streak only from games of their own day', () => {
    const stats = computeQuickStats(
      [
        day('2027-01-05'),
        day('2027-01-06', { found: [], score: 0 }),
        day('2027-01-07', { played_on: '2027-01-09' }),
        day('2027-01-09', {
          found: ['aika', 'sakila'],
          score: 10,
          word_count: 2,
          elapsed_ms: 9000,
        }),
        day('2027-01-10', { finished_at: null, elapsed_ms: 99_000 }),
      ],
      '2027-01-10',
    );
    expect(stats).toMatchObject({
      games: 4,
      fullGames: 1,
      currentStreak: 1,
      bestStreak: 2,
      averageResult: 30,
      words: 4,
      pangrams: 1,
      longestWord: 'sakila',
      longestMs: 9000,
    });
    expect(stats.ranks['Täysi kenno']).toBe(1);
  });
});

describe('evaluateQuickAchievements', () => {
  const stats = (over: Partial<ReturnType<typeof computeQuickStats>> = {}) => ({
    ...computeQuickStats([]),
    ...over,
  });
  const tiers = (over: Parameters<typeof stats>[0]) =>
    Object.fromEntries(evaluateQuickAchievements(stats(over)).map((a) => [a.id, a.unlockedTier]));

  it('starts from nothing and has a tier for each number', () => {
    expect(tiers({})).toEqual({
      quick_streak: 0,
      quick_words: 0,
      quick_pangrams: 0,
      quick_full: 0,
      quick_time: 0,
    });
    expect(
      tiers({ bestStreak: 7, words: 250, pangrams: 50, fullGames: 25, longestMs: 240_000 }),
    ).toEqual({
      quick_streak: 1,
      quick_words: 2,
      quick_pangrams: 3,
      quick_full: 4,
      quick_time: 5,
    });
    // The clock has not reached a second before it is full
    expect(tiers({ longestMs: 89_999 }).quick_time).toBe(0);
    expect(tiers({ longestMs: 90_000 }).quick_time).toBe(1);
  });

  it('adds the extra words only when their number is given', () => {
    const everyone = evaluateQuickAchievements(stats());
    const supporter = evaluateQuickAchievements(stats(), 3);
    expect(supporter.slice(0, -1)).toEqual(everyone);
    expect(supporter.at(-1)).toMatchObject({ id: 'quick_extra_words', unlockedTier: 1 });
  });

  it('finds the achievements that reached a new tier', () => {
    const before = evaluateQuickAchievements(stats({ words: 49, fullGames: 1 }));
    const after = evaluateQuickAchievements(stats({ words: 260, fullGames: 2 }));
    expect(newlyReachedTiers(before, after).map((a) => [a.id, a.currentTier.name])).toEqual([
      ['quick_words', 'Hopea'],
    ]);
    expect(newlyReachedTiers(after, after)).toEqual([]);
  });
});
