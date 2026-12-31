import {
  AUTH_TOKEN_STORAGE_KEY,
  getHelsinkiDateString,
  STATS_STORAGE_KEY,
  type PlayerStats,
} from '@sanakenno/shared';
import {
  loadFromStorage,
  loadStoredToken,
  saveToStorage,
  type PersistedPuzzleState,
} from '../gameplay/storage.js';
import { readAllQuickDays } from '../quick-game/quick-storage.js';

export type WelcomeGame = 'sanakenno' | 'pikakenno';

/** The Helsinki date when the player closed the welcome of a game. On this device only. */
const seenKey = (game: WelcomeGame): string => `sanakenno_welcome_seen_${game}`;

/** For a browser that refuses to store the date. */
const closedNow = new Map<WelcomeGame, string>();

const readSeen = (game: WelcomeGame): string | null =>
  loadFromStorage<string>(seenKey(game)) ?? closedNow.get(game) ?? null;

export function markWelcomeSeen(game: WelcomeGame): void {
  const today = getHelsinkiDateString();
  try {
    saveToStorage(seenKey(game), today);
  } catch {
    // Checked below, since a full storage fails without an error
  }
  if (loadFromStorage<string>(seenKey(game)) !== today) closedNow.set(game, today);
}

/** Whether a welcome was closed today, so that the tip about the other game waits for a new day. */
export function wasWelcomedToday(): boolean {
  const today = getHelsinkiDateString();
  return readSeen('sanakenno') === today || readSeen('pikakenno') === today;
}

function hasBoardProgress(): boolean {
  if ((loadFromStorage<PlayerStats>(STATS_STORAGE_KEY)?.records?.length ?? 0) > 0) return true;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !/^(sanakenno_state|revealed)_\d+$/.test(key)) continue;
      if (key.startsWith('revealed')) return true;
      const saved = loadFromStorage<PersistedPuzzleState>(key);
      if (saved?.foundWords?.length || saved?.hintsUnlocked?.length) return true;
    }
  } catch {
    // Without storage there is nothing to read
  }
  return false;
}

/**
 * Whether the player is new to the game. The account that comes with the first progress, or with
 * connecting a device, tells that Sanakenno is familiar. Pikakenno is new until its first try.
 */
export function shouldWelcome(game: WelcomeGame): boolean {
  if (readSeen(game) !== null) return false;
  if (game === 'pikakenno') return readAllQuickDays().length === 0;
  return !hasBoardProgress() && loadStoredToken(AUTH_TOKEN_STORAGE_KEY) === null;
}
