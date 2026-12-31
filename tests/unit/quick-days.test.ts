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
    tries: 1,
    revealed_at: null,
    most_words: 0,
    most_pangrams: 0,
    longest_ms: 0,
    ...over,
  });
  const both = (a: Partial<QuickDay>, b: Partial<QuickDay>) => {
    const merged = mergeQuickDays(day(a), day(b));
    expect(mergeQuickDays(day(b), day(a))).toEqual(merged);
    expect(mergeQuickDays(merged, day(a))).toEqual(merged);
    return merged;
  };

  it('keeps the run with the most points as a whole, and the larger number of tries', () => {
    const best = { score: 9, elapsed_ms: 60_000, found: ['sakila'], finished_at: 8 };
    const longer = { score: 2, elapsed_ms: 90_000, found: ['aika', 'kala'], finished_at: 5 };
    expect(both({ ...best, tries: 2 }, { ...longer, tries: 3 })).toEqual(
      day({ ...best, tries: 3 }),
    );
    // The first of equal ones stays, and an unfinished day has no run to offer
    expect(both({ ...best, finished_at: 3 }, best).finished_at).toBe(3);
    expect(both(best, { tries: 3 })).toEqual(day({ ...best, tries: 3 }));
  });

  it('keeps the first reveal and every run that ended before its device heard of it', () => {
    const first = { score: 1, finished_at: 5, revealed_at: 6 };
    const later = { score: 9, finished_at: 7, tries: 2 };
    expect(both(first, later)).toEqual(day({ ...later, revealed_at: 6 }));
    expect(both(first, { ...first, revealed_at: 9 }).revealed_at).toBe(6);
  });

  it('gives the same day in every order of arrival', () => {
    const copies = [
      day({ score: 1, finished_at: 5, tries: 3 }),
      day({ score: 1, finished_at: 5, tries: 3, revealed_at: 6 }),
      day({ score: 9, finished_at: 8, tries: 2 }),
      day({ score: 4, finished_at: 7, tries: 5 }), // More than there are
    ];
    const orders = (rest: QuickDay[]): QuickDay[][] =>
      rest.length === 0
        ? [[]]
        : rest.flatMap((first) =>
            orders(rest.filter((copy) => copy !== first)).map((tail) => [first, ...tail]),
          );
    expect(orders(copies)).toHaveLength(24);
    for (const order of orders(copies)) {
      expect(order.reduce(mergeQuickDays)).toEqual(
        day({ score: 9, finished_at: 8, tries: 3, revealed_at: 6 }),
      );
    }
  });

  it('keeps the first day of playing', () => {
    expect(both({ played_on: '2027-01-12' }, {}).played_on).toBe('2027-01-10');
  });
});

describe('Achievements of a day with several runs', () => {
  const run = (score: number, found: string[], ms: number): QuickDay => ({
    date: '2027-01-10',
    number: 12,
    found,
    score,
    max_score: 200,
    word_count: 100,
    elapsed_ms: ms,
    played_on: '2027-01-10',
    finished_at: score,
    tries: 1,
    revealed_at: null,
    most_words: found.length,
    most_pangrams: found.filter((word) => word === 'sakila').length,
    longest_ms: ms,
  });
  const long = run(50, ['sakila', ...Array.from({ length: 49 }, () => 'aika')], 100_000);
  const better = run(60, ['kalakala'], 65_000);

  it('are not taken back by a better run with fewer words, pangrams or less time', () => {
    const values = (day: QuickDay) =>
      evaluateQuickAchievements(computeQuickStats([day])).map((a) => [a.id, a.currentValue]);
    const merged = mergeQuickDays(long, better);
    expect(merged).toMatchObject({ found: ['kalakala'], score: 60, elapsed_ms: 65_000 });
    expect(mergeQuickDays(better, long)).toEqual(merged);
    expect(values(merged)).toEqual(values(long));
    expect(Object.fromEntries(values(merged))).toMatchObject({
      quick_words: 50,
      quick_pangrams: 1,
      quick_time: 100,
    });
    // Statistics are those of the best run, except for the longest time of all
    expect(computeQuickStats([merged])).toMatchObject({
      words: 1,
      pangrams: 0,
      longestMs: 100_000,
    });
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
    tries: 1,
    revealed_at: null,
    most_words: 0,
    most_pangrams: 0,
    longest_ms: 0,
    ...over,
  });
  it('counts finished tries, and the streak only from games of their own day', () => {
    const stats = computeQuickStats(
      [
        day('2027-01-05', { tries: 3 }),
        day('2027-01-06', { found: [], score: 0 }),
        day('2027-01-07', { played_on: '2027-01-09' }),
        day('2027-01-09', {
          found: ['aika', 'sakila'],
          score: 10,
          word_count: 2,
          elapsed_ms: 9000,
          longest_ms: 12_000,
        }),
        day('2027-01-10', { finished_at: null, elapsed_ms: 99_000, tries: 7 }),
      ],
      '2027-01-10',
    );
    expect(stats).toMatchObject({
      games: 4,
      tries: 6,
      fullGames: 1,
      currentStreak: 1,
      bestStreak: 2,
      averageResult: 30,
      words: 4,
      pangrams: 1,
      longestWord: 'sakila',
      longestMs: 12_000,
    });
    expect(stats.ranks['Täysi kenno']).toBe(1);

    // A word of today would help in the next try
    const today = (over: Partial<QuickDay>) =>
      computeQuickStats([day('2027-01-10', { found: ['sakila'], ...over })], '2027-01-10');
    expect(today({})).toMatchObject({ words: 1, longestWord: '' });
    expect(today({ revealed_at: 5 }).longestWord).toBe('sakila');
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
      quick_tries: 0,
    });
    expect(
      tiers({
        bestStreak: 7,
        fullGames: 25,
        most: { words: 250, pangrams: 50 },
        longestMs: 240_000,
        tries: 75,
      }),
    ).toEqual({
      quick_streak: 1,
      quick_words: 2,
      quick_pangrams: 3,
      quick_full: 4,
      quick_time: 5,
      quick_tries: 3,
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
    const before = evaluateQuickAchievements(
      stats({ most: { words: 49, pangrams: 0 }, fullGames: 1 }),
    );
    const after = evaluateQuickAchievements(
      stats({ most: { words: 260, pangrams: 0 }, fullGames: 2 }),
    );
    expect(newlyReachedTiers(before, after).map((a) => [a.id, a.currentTier.name])).toEqual([
      ['quick_words', 'Hopea'],
    ]);
    expect(newlyReachedTiers(after, after)).toEqual([]);
  });
});
