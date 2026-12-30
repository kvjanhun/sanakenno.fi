import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { isSameQuickDay, mergeQuickDays } from '@sanakenno/shared';
import { loadFromStorage, removeFromStorage, saveToStorage } from '../gameplay/storage.js';

const DAY_KEY = /^sanakenno_quick_\d{4}-\d{2}-\d{2}$/;
const CACHE_KEY = 'sanakenno_quick_cache';
const MAX_CACHED_GAMES = 7;

export const quickDayKey = (date: string): string => `sanakenno_quick_${date}`;

/** A try that has not ended. It stays on this device. */
export interface QuickRun {
  /** Tells the try from others of the same day, which another tab may have begun. */
  id: string;
  /** Which try of the day it is. */
  number?: number;
  found: string[];
  elapsed_ms: number;
}
const quickRunKey = (date: string): string => `sanakenno_quick_run_${date}`;

export function readQuickRun(date: string): QuickRun | null {
  const run = loadFromStorage<QuickRun>(quickRunKey(date));
  return run && Array.isArray(run.found) && Number.isFinite(run.elapsed_ms) ? run : null;
}

export const saveQuickRun = (date: string, run: QuickRun): void =>
  saveToStorage(quickRunKey(date), run);

export const clearQuickRun = (date: string): void => removeFromStorage(quickRunKey(date));

/** What is stored of a day. */
export function readQuickDay(date: string): QuickDay | null {
  const day = loadFromStorage<QuickDay>(quickDayKey(date));
  return day && Array.isArray(day.found) && Number.isFinite(day.most_words) ? day : null;
}

/** Store a day, combined with what another tab or device has stored of it. Returns the result. */
export function saveQuickDay(day: QuickDay): QuickDay {
  const stored = readQuickDay(day.date);
  const merged = stored ? mergeQuickDays(stored, day) : day;
  if (!stored || !isSameQuickDay(stored, merged)) saveToStorage(quickDayKey(day.date), merged);
  return merged;
}

/** Every stored day in order. */
export function readAllQuickDays(): QuickDay[] {
  const days: QuickDay[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      const day = key && DAY_KEY.test(key) ? readQuickDay(key.slice(-10)) : null;
      if (day) days.push(day);
    }
  } catch {
    // Without storage there is nothing to read
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

/** Combine the days that the server has with the stored ones. Returns whether any changed. */
export function applyServerQuickDays(days: readonly QuickDay[]): boolean {
  let changed = false;
  for (const day of days) {
    const stored = readQuickDay(day.date);
    const merged = saveQuickDay(day);
    if (!stored || !isSameQuickDay(stored, merged)) changed = true;
  }
  return changed;
}

/** Whether the server should hear about a stored day. */
export const isQuickDayAhead = (stored: QuickDay, server: QuickDay | undefined): boolean =>
  !server || !isSameQuickDay(mergeQuickDays(server, stored), server);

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
