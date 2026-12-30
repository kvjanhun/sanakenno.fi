import { isPangram } from './scoring.js';

/** Rules of Pikakenno, the timed game with five letters. */
export const QUICK_GAME_LETTERS = 5;
export const QUICK_GAME_MIN_WORDS = 20;
export const QUICK_GAME_MAX_WORDS = 45;
/** How many letters the day's Pikakenno and Sanakenno may share. */
export const QUICK_GAME_MAX_SHARED_LETTERS = 2;
export const QUICK_GAME_START_MS = 60_000;

/** Time that a found word adds to the clock. */
export function quickGameExtraMs(word: string, letters: string[]): number {
  return isPangram(word, letters) ? 15_000 : 5_000;
}
