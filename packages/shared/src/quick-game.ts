import { isPangram, RANK_NAMES, type RankName } from './scoring.js';
import { computeStreak, getHelsinkiDateString } from './stats.js';

/** Rules of Pikakenno, the timed game with five letters. */
export const QUICK_GAME_LETTERS = 5;
export const QUICK_GAME_MIN_WORDS = 20;
export const QUICK_GAME_MAX_WORDS = 45;
/** How many letters the day's Pikakenno and Sanakenno may share. */
export const QUICK_GAME_MAX_SHARED_LETTERS = 2;
/** How many times a day can be tried. The answers are shown after the last one. */
export const QUICK_GAME_MAX_TRIES = 3;
export const QUICK_GAME_START_MS = 60_000;
/** From how many seconds left the letters glow red. */
export const QUICK_GAME_LAST_SECONDS = 5;

/** Percentages of the maximum score for the ranks, in the order of `RANK_NAMES`. */
const RANK_PERCENTAGES = [0, 5, 10, 20, 30, 40, 50, 100] as const;

/** Time that a found word adds to the clock. */
export function quickGameExtraMs(word: string, letters: string[]): number {
  return isPangram(word, letters) ? 15_000 : 5_000;
}

/** All the time of a game: the first minute and what the found words have added. */
export function quickGameTotalMs(found: readonly string[], letters: string[]): number {
  return found.reduce((sum, word) => sum + quickGameExtraMs(word, letters), QUICK_GAME_START_MS);
}

/** The rank in Pikakenno. The names are those of Sanakenno, but the limits are lower. */
export function quickRankForScore(score: number, maxScore: number): RankName {
  if (maxScore <= 0) return RANK_NAMES[0];
  const reached = RANK_PERCENTAGES.filter((pct) => score * 100 >= pct * maxScore).length;
  return RANK_NAMES[Math.max(1, reached) - 1]!;
}

/**
 * What counts of a day: its best finished run as a whole, the number of tries, and whether the
 * answers have been revealed, by the player or by the end of the last try, which ends the day.
 */
export interface QuickDay {
  /** The day of the game, `YYYY-MM-DD`. */
  date: string;
  number: number;
  /** Tries that have begun before the answers were revealed. */
  tries: number;
  /** Words of the best run in the order they were found. */
  found: string[];
  score: number;
  max_score: number;
  word_count: number;
  /** How long the best run lasted. */
  elapsed_ms: number;
  /** The Helsinki date on which the first try began. The streak counts only games of the same day. */
  played_on: string;
  /** When the best run ended, in milliseconds, or null before any run has ended. */
  finished_at: number | null;
  /** When the answers were revealed, in milliseconds. */
  revealed_at: number | null;
  /**
   * The most of each that any finished run of the day has had. Achievements count these, so a
   * better run with fewer words or less time takes none away.
   */
  most_words: number;
  most_pangrams: number;
  longest_ms: number;
}

/** A word has only letters of its game, so five different ones are all of them. */
export const countQuickPangrams = (found: readonly string[]): number =>
  found.filter((word) => new Set(word).size === QUICK_GAME_LETTERS).length;

/**
 * Combine two copies of the same day. A device starts no counted runs once it knows of a reveal,
 * so every finished run in a copy counts, whichever copy arrives first.
 */
export function mergeQuickDays(a: QuickDay, b: QuickDay): QuickDay {
  const reveals = [a, b].flatMap((day) => day.revealed_at ?? []);
  const [best] = [a, b]
    .filter((day) => day.finished_at !== null)
    .sort((x, y) => y.score - x.score || x.finished_at! - y.finished_at!);
  return {
    ...(best ?? a),
    tries: Math.min(QUICK_GAME_MAX_TRIES, Math.max(a.tries, b.tries)),
    played_on: a.played_on < b.played_on ? a.played_on : b.played_on,
    revealed_at: reveals.length > 0 ? Math.min(...reveals) : null,
    most_words: Math.max(a.most_words, b.most_words),
    most_pangrams: Math.max(a.most_pangrams, b.most_pangrams),
    longest_ms: Math.max(a.longest_ms, b.longest_ms),
  };
}

export function isSameQuickDay(a: QuickDay, b: QuickDay): boolean {
  return (Object.keys(a) as Array<keyof QuickDay>).every(
    (key) => String(a[key]) === String(b[key]),
  );
}

export interface QuickStats {
  games: number;
  /** Tries on all the days together. */
  tries: number;
  /** Days with every word found. */
  fullGames: number;
  currentStreak: number;
  bestStreak: number;
  /** Average percent of the maximum score. */
  averageResult: number;
  words: number;
  pangrams: number;
  /** Leaves out today's words while the day can still be tried. */
  longestWord: string;
  /** The longest of all finished runs, best or not. */
  longestMs: number;
  ranks: Record<RankName, number>;
  /** Words and pangrams over the most of every day, whichever run had it. These never get smaller. */
  most: { words: number; pangrams: number };
}

/** Numbers of the best runs. The streak counts days whose first try began on the game's day. */
export function computeQuickStats(
  days: readonly QuickDay[],
  today = getHelsinkiDateString(),
): QuickStats {
  const played = days.filter((day) => day.finished_at !== null);
  const words = played.flatMap((day) => day.found);
  const shownWords = played
    .filter((day) => day.revealed_at !== null || day.date < today)
    .flatMap((day) => day.found);
  const ranks = Object.fromEntries(RANK_NAMES.map((name) => [name, 0])) as Record<RankName, number>;
  for (const day of played) ranks[quickRankForScore(day.score, day.max_score)] += 1;
  const streak = computeStreak(
    played.map((day) => ({ date: day.date, words_found: 1, is_daily: day.played_on === day.date })),
    today,
  );
  const percent = (day: QuickDay) => (day.max_score > 0 ? (day.score / day.max_score) * 100 : 0);
  return {
    games: played.length,
    tries: played.reduce((sum, day) => sum + day.tries, 0),
    fullGames: played.filter((day) => day.word_count > 0 && day.found.length >= day.word_count)
      .length,
    currentStreak: streak.current,
    bestStreak: streak.best,
    averageResult:
      played.length === 0 ? 0 : played.reduce((sum, d) => sum + percent(d), 0) / played.length,
    words: words.length,
    pangrams: countQuickPangrams(words),
    longestWord: shownWords.reduce((best, word) => (word.length > best.length ? word : best), ''),
    longestMs: Math.max(0, ...played.map((day) => day.longest_ms)),
    ranks,
    most: {
      words: played.reduce((sum, day) => sum + day.most_words, 0),
      pangrams: played.reduce((sum, day) => sum + day.most_pangrams, 0),
    },
  };
}

/** Whole seconds as `m:ss`. */
export function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** `1 yritys`, `3 yritystä`. */
export const formatTries = (tries: number): string =>
  `${tries} ${tries === 1 ? 'yritys' : 'yritystä'}`;

/** The text that shares the best run of a day and the number of tries. */
export function buildQuickShareText(day: QuickDay): string {
  const rank = quickRankForScore(day.score, day.max_score);
  const trophy = rank === 'Ällistyttävä' || rank === 'Täysi kenno' ? '\u{1F3C6} ' : '';
  return [
    `Pikakenno #${day.number}`,
    `${trophy}${rank} \u00B7 ${day.score} p.`,
    `\u26A1 ${day.found.length} ${day.found.length === 1 ? 'sana' : 'sanaa'} \u00B7 ${formatClock(Math.round(day.elapsed_ms / 1000))} \u00B7 ${formatTries(day.tries)}`,
    'sanakenno.fi/pikakenno',
  ].join('\n');
}
