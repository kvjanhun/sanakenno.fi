import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';

export const BONUS_STATE_PREFIX = 'sanakenno_bonus_';
const BONUS_CACHE_KEY = 'sanakenno_bonus_words_cache';
const MAX_CACHED_PUZZLES = 7;

type BonusCache = Array<{ slot: number; hashes: string[] }>;

export function bonusStateKey(slot: number): string {
  return `${BONUS_STATE_PREFIX}${slot}`;
}

/** Bonus words found on this device for a puzzle, in the order they were found. */
export function readFoundBonusWords(slot: number): string[] {
  const stored = loadFromStorage<unknown>(bonusStateKey(slot));
  return Array.isArray(stored) ? stored.filter((w): w is string => typeof w === 'string') : [];
}

export function saveFoundBonusWords(slot: number, words: readonly string[]): void {
  saveToStorage(bonusStateKey(slot), words);
}

/** Every puzzle with found bonus words on this device. */
export function readAllFoundBonusWords(): Array<{ slot: number; words: string[] }> {
  const slots: number[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const match = /^sanakenno_bonus_(\d+)$/.exec(window.localStorage.key(i) ?? '');
      if (match) slots.push(Number(match[1]));
    }
  } catch {
    // Storage is not available
  }
  return slots
    .map((slot) => ({ slot, words: readFoundBonusWords(slot) }))
    .filter(({ words }) => words.length > 0);
}

export function countFoundBonusWords(): number {
  return readAllFoundBonusWords().reduce((sum, { words }) => sum + words.length, 0);
}

export function cacheBonusHashes(slot: number, hashes: string[]): void {
  const others = (loadFromStorage<BonusCache>(BONUS_CACHE_KEY) ?? []).filter(
    (entry) => entry.slot !== slot,
  );
  saveToStorage(BONUS_CACHE_KEY, [{ slot, hashes }, ...others].slice(0, MAX_CACHED_PUZZLES));
}

export function readCachedBonusHashes(slot: number): string[] | null {
  const cache = loadFromStorage<BonusCache>(BONUS_CACHE_KEY) ?? [];
  return cache.find((entry) => entry.slot === slot)?.hashes ?? null;
}
