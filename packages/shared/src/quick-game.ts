import { isPangram, RANK_NAMES, type RankName } from './scoring.js';
import { computeStreak } from './stats.js';

/** Rules of Pikakenno, the timed game with five letters. */
export const QUICK_GAME_LETTERS = 5;
export const QUICK_GAME_MIN_WORDS = 20;
export const QUICK_GAME_MAX_WORDS = 45;
/** How many letters the day's Pikakenno and Sanakenno may share. */
export const QUICK_GAME_MAX_SHARED_LETTERS = 2;
export const QUICK_GAME_START_MS = 60_000;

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

/** The first try of a day, the only one that counts. */
export interface QuickDay {
  /** The day of the game, `YYYY-MM-DD`. */
  date: string;
  number: number;
  /** Found words in the order they were found. */
  found: string[];
  score: number;
  max_score: number;
  word_count: number;
  /** Time played, which is how long the player survived once the try is finished. */
  elapsed_ms: number;
  /** The Helsinki date on which the try began. The streak counts only games of the same day. */
  played_on: string;
  /** When the try ended, in milliseconds, or null while it is unfinished. */
  finished_at: number | null;
}

/** Which of two copies of the same day counts as the first try. */
export function mergeQuickDays(a: QuickDay, b: QuickDay): QuickDay {
  if (a.finished_at !== null && b.finished_at !== null) {
    return b.finished_at < a.finished_at ? b : a;
  }
  if (a.finished_at !== null) return a;
  if (b.finished_at !== null) return b;
  return b.elapsed_ms > a.elapsed_ms ? b : a;
}

export interface QuickStats {
  games: number;
  /** Tries with every word found. */
  fullGames: number;
  currentStreak: number;
  bestStreak: number;
  /** Average percent of the maximum score. */
  averageResult: number;
  words: number;
  pangrams: number;
  longestWord: string;
  longestMs: number;
  ranks: Record<RankName, number>;
}

/** Numbers of the finished first tries. The streak counts those that began on the game's day. */
export function computeQuickStats(days: readonly QuickDay[], today?: string): QuickStats {
  const played = days.filter((day) => day.finished_at !== null);
  const words = played.flatMap((day) => day.found);
  const ranks = Object.fromEntries(RANK_NAMES.map((name) => [name, 0])) as Record<RankName, number>;
  for (const day of played) ranks[quickRankForScore(day.score, day.max_score)] += 1;
  const streak = computeStreak(
    played.map((day) => ({ date: day.date, words_found: 1, is_daily: day.played_on === day.date })),
    today,
  );
  const percent = (day: QuickDay) => (day.max_score > 0 ? (day.score / day.max_score) * 100 : 0);
  return {
    games: played.length,
    fullGames: played.filter((day) => day.word_count > 0 && day.found.length >= day.word_count)
      .length,
    currentStreak: streak.current,
    bestStreak: streak.best,
    averageResult:
      played.length === 0 ? 0 : played.reduce((sum, d) => sum + percent(d), 0) / played.length,
    words: words.length,
    // A word has only letters of its game, so five different ones are all of them
    pangrams: words.filter((word) => new Set(word).size === QUICK_GAME_LETTERS).length,
    longestWord: words.reduce((best, word) => (word.length > best.length ? word : best), ''),
    longestMs: Math.max(0, ...played.map((day) => day.elapsed_ms)),
    ranks,
  };
}

/** Whole seconds as `m:ss`. */
export function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The text that shares the first try of a day. */
export function buildQuickShareText(day: QuickDay): string {
  const rank = quickRankForScore(day.score, day.max_score);
  const trophy = rank === 'Ällistyttävä' || rank === 'Täysi kenno' ? '\u{1F3C6} ' : '';
  return [
    `Pikakenno #${day.number}`,
    `${trophy}${rank} \u00B7 ${day.score} p.`,
    `\u26A1 ${day.found.length} ${day.found.length === 1 ? 'sana' : 'sanaa'} \u00B7 ${formatClock(Math.round(day.elapsed_ms / 1000))}`,
    'sanakenno.fi/pikakenno',
  ].join('\n');
}
