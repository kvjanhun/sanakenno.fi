import { useEffect } from 'react';
import { AUTH_TOKEN_STORAGE_KEY, type ExtraWordsSync } from '@sanakenno/shared';
import { postSyncExtraWords } from '../../api/client.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { loadStoredToken } from '../gameplay/storage.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { FOREGROUND_SYNC_MIN_INTERVAL_MS } from '../player-sync/useForegroundSync.js';
import {
  bonusStateKey,
  readAllFoundBonusWords,
  readFoundBonusWords,
  saveFoundBonusWords,
  type BonusPuzzle,
} from './bonus-storage.js';
import { isSamePuzzle, useBonusWordsStore } from './useBonusWordsStore.js';

const SEND_DELAY_MS = 1500;

/** Puzzles with unsent finds, by their storage key. */
const pending = new Map<string, BonusPuzzle>();
let sendTimer: ReturnType<typeof setTimeout> | null = null;
/** Clear marker the pending queue was filled under. */
let pendingMarker: string | null = null;

/** Forget queued finds from before progress was cleared, here or in another tab. */
function discardClearedPending(): void {
  if (readClearMarker() !== pendingMarker) {
    pending.clear();
    pendingMarker = null;
  }
}

/** Drop queued bonus-word finds and stop the pending send timer. */
export function cancelPendingBonusSync(): void {
  if (sendTimer) clearTimeout(sendTimer);
  sendTimer = null;
  pending.clear();
  pendingMarker = null;
}

/** Add the words saved on the server to this device. Words are only ever added. */
function mergeSavedWords(saved: ExtraWordsSync): boolean {
  let changed = false;
  for (const { game, puzzle_number: number, words } of saved.puzzles) {
    const puzzle = { game, number };
    const local = readFoundBonusWords(puzzle);
    const merged = [...new Set([...local, ...words])];
    if (merged.length > local.length) {
      saveFoundBonusWords(puzzle, merged);
      changed = true;
    }
  }
  return changed;
}

/**
 * Send found bonus words and take in the ones that the player's other devices have found. Without
 * `only` it sends every puzzle. A failure needs no retry here, since the next full sync sends all.
 */
export async function syncBonusWords(only?: readonly BonusPuzzle[]): Promise<void> {
  const found = readAllFoundBonusWords().filter(
    (puzzle) => !only || only.some((p) => isSamePuzzle(p, puzzle)),
  );
  const marker = readClearMarker();
  let token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
  if (!token && found.length > 0) {
    token = await useAuthStore.getState().ensurePlayerInitialized();
  }
  if (!token || readClearMarker() !== marker) return;

  const puzzles = found.map(({ game, number, words }) => ({ game, puzzle_number: number, words }));
  try {
    const saved = await postSyncExtraWords(token, { puzzles }, only !== undefined);
    // Deleted progress must not come back, and another player's words do not belong here
    if (readClearMarker() !== marker || loadStoredToken(AUTH_TOKEN_STORAGE_KEY) !== token) return;
    if (mergeSavedWords(saved)) {
      await useBonusWordsStore.getState().refresh();
      useAuthStore.getState().bumpSyncRevision();
    }
  } catch {
    // Offline or locked
  }
}

function sendPending(): void {
  if (sendTimer) clearTimeout(sendTimer);
  sendTimer = null;
  discardClearedPending();
  if (pending.size === 0) return;
  const puzzles = [...pending.values()];
  pending.clear();
  pendingMarker = null;
  void syncBonusWords(puzzles);
}

/** Send a puzzle's bonus words soon, together with others found right after. */
export function queueBonusWordsSync(puzzle: BonusPuzzle): void {
  discardClearedPending();
  pendingMarker = readClearMarker();
  pending.set(bonusStateKey(puzzle), puzzle);
  if (sendTimer) clearTimeout(sendTimer);
  sendTimer = setTimeout(sendPending, SEND_DELAY_MS);
}

/** Keep the bonus words of a supporter in step with their other devices while a game is open. */
export function useBonusWordsSync(unlocked: boolean): void {
  const playerId = useAuthStore((s) => s.playerId);

  // Runs after signing in and after pairing with another player
  useEffect(() => {
    if (unlocked && playerId !== null) void syncBonusWords();
  }, [unlocked, playerId]);

  useEffect(() => {
    if (!unlocked) return;
    let lastFullSync = Date.now();
    const syncAll = (): void => {
      lastFullSync = Date.now();
      void syncBonusWords();
    };
    const handleVisibility = (): void => {
      if (document.visibilityState === 'hidden') sendPending();
      else if (Date.now() - lastFullSync >= FOREGROUND_SYNC_MIN_INTERVAL_MS) syncAll();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', sendPending);
    window.addEventListener('online', syncAll);
    return () => {
      sendPending();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', sendPending);
      window.removeEventListener('online', syncAll);
    };
  }, [unlocked]);
}
