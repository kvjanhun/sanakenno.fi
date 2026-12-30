import { describe, expect, it } from 'vitest';
import { computeQuickStats, mergeQuickDays, type QuickDay } from '@sanakenno/shared';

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
