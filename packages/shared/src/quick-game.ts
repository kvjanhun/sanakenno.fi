import { isPangram, RANK_NAMES, type RankName } from './scoring.js';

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
