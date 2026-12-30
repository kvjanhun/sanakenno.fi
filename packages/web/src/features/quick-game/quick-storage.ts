import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { mergeQuickDays } from '@sanakenno/shared';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';

const DAY_KEY = /^sanakenno_quick_\d{4}-\d{2}-\d{2}$/;
const CACHE_KEY = 'sanakenno_quick_cache';
const MAX_CACHED_GAMES = 7;

export const quickDayKey = (date: string): string => `sanakenno_quick_${date}`;

export const isQuickDayKey = (key: string): boolean => DAY_KEY.test(key);

/** The stored first try of a day. */
export function readQuickDay(date: string): QuickDay | null {
  const day = loadFromStorage<QuickDay>(quickDayKey(date));
  return day && Array.isArray(day.found) && Number.isFinite(day.elapsed_ms) ? day : null;
}

/** Store a first try, unless another tab or device has one that counts instead. Returns the winner. */
export function saveQuickDay(day: QuickDay): QuickDay {
  const stored = readQuickDay(day.date);
  // Of two equal copies the newer one, `day`, has the latest words
  const winner = stored ? mergeQuickDays(day, stored) : day;
  if (winner === day) saveToStorage(quickDayKey(day.date), day);
  return winner;
}

/** Keep fetched games, the latest first, so that they can be played without a connection. */
export function cacheQuickGame(game: DailyQuickGame): void {
  const games = loadFromStorage<DailyQuickGame[]>(CACHE_KEY) ?? [];
  saveToStorage(
    CACHE_KEY,
    [game, ...games.filter((cached) => cached.date !== game.date)].slice(0, MAX_CACHED_GAMES),
  );
}

export function readCachedQuickGame(date: string): DailyQuickGame | null {
  const games = loadFromStorage<DailyQuickGame[]>(CACHE_KEY) ?? [];
  return games.find((game) => game.date === date) ?? null;
}
