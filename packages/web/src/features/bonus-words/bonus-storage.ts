import type { ExtraWordsGame } from '@sanakenno/shared';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';

/** A puzzle of either game: Sanakenno's by slot and Pikakenno's by the number of its day. */
export interface BonusPuzzle {
  game: ExtraWordsGame;
  number: number;
}

const STATE_PREFIXES: Record<ExtraWordsGame, string> = {
  sanakenno: 'sanakenno_bonus_',
  pikakenno: 'sanakenno_quick_bonus_',
};
const CACHE_KEYS: Record<ExtraWordsGame, string> = {
  sanakenno: 'sanakenno_bonus_words_cache',
  pikakenno: 'sanakenno_quick_bonus_words_cache',
};
const MAX_CACHED_PUZZLES = 7;

type BonusCache = Array<{ slot: number; hashes: string[] }>;

export function bonusStateKey({ game, number }: BonusPuzzle): string {
  return `${STATE_PREFIXES[game]}${number}`;
}

/** Bonus words found on this device for a puzzle, in the order they were found. */
export function readFoundBonusWords(puzzle: BonusPuzzle): string[] {
  const stored = loadFromStorage<unknown>(bonusStateKey(puzzle));
  return Array.isArray(stored) ? stored.filter((w): w is string => typeof w === 'string') : [];
}

export function saveFoundBonusWords(puzzle: BonusPuzzle, words: readonly string[]): void {
  saveToStorage(bonusStateKey(puzzle), words);
}

/** Every puzzle with found bonus words on this device. */
export function readAllFoundBonusWords(): Array<BonusPuzzle & { words: string[] }> {
  const puzzles: BonusPuzzle[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const match = /^sanakenno_(quick_)?bonus_(\d+)$/.exec(window.localStorage.key(i) ?? '');
      if (!match) continue;
      puzzles.push({ game: match[1] ? 'pikakenno' : 'sanakenno', number: Number(match[2]) });
    }
  } catch {
    // Storage is not available
  }
  return puzzles
    .map((puzzle) => ({ ...puzzle, words: readFoundBonusWords(puzzle) }))
    .filter(({ words }) => words.length > 0);
}

export function countFoundBonusWords(game: ExtraWordsGame): number {
  return readAllFoundBonusWords()
    .filter((puzzle) => puzzle.game === game)
    .reduce((sum, { words }) => sum + words.length, 0);
}

/** Number of distinct puzzles or days with at least one found bonus word. */
export function countFoundBonusPuzzles(game: ExtraWordsGame): number {
  return readAllFoundBonusWords().filter((puzzle) => puzzle.game === game).length;
}

export function cacheBonusHashes({ game, number }: BonusPuzzle, hashes: string[]): void {
  const others = (loadFromStorage<BonusCache>(CACHE_KEYS[game]) ?? []).filter(
    (entry) => entry.slot !== number,
  );
  saveToStorage(
    CACHE_KEYS[game],
    [{ slot: number, hashes }, ...others].slice(0, MAX_CACHED_PUZZLES),
  );
}

export function readCachedBonusHashes({ game, number }: BonusPuzzle): string[] | null {
  const cache = loadFromStorage<BonusCache>(CACHE_KEYS[game]) ?? [];
  return cache.find((entry) => entry.slot === number)?.hashes ?? null;
}
