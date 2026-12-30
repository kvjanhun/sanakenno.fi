import { useEffect } from 'react';
import { AUTH_TOKEN_STORAGE_KEY, type ExtraWordsSync } from '@sanakenno/shared';
import { postSyncExtraWords } from '../../api/client.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { loadStoredToken } from '../gameplay/storage.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { FOREGROUND_SYNC_MIN_INTERVAL_MS } from '../player-sync/useForegroundSync.js';
import {
  readAllFoundBonusWords,
  readFoundBonusWords,
  saveFoundBonusWords,
} from './bonus-storage.js';
import { useBonusWordsStore } from './useBonusWordsStore.js';

const SEND_DELAY_MS = 1500;

const pendingSlots = new Set<number>();
let sendTimer: ReturnType<typeof setTimeout> | null = null;

/** Add the words saved on the server to this device. Words are only ever added. */
function mergeSavedWords(saved: ExtraWordsSync): boolean {
  let changed = false;
  for (const { game, puzzle_number: slot, words } of saved.puzzles) {
    if (game !== 'sanakenno') continue;
    const local = readFoundBonusWords(slot);
    const merged = [...new Set([...local, ...words])];
    if (merged.length > local.length) {
      saveFoundBonusWords(slot, merged);
      changed = true;
    }
  }
  return changed;
}

/**
 * Send found bonus words and take in the ones that the player's other devices have found. Without
 * `slots` it sends every puzzle. A failure needs no retry here, since the next full sync sends all.
 */
export async function syncBonusWords(slots?: readonly number[]): Promise<void> {
  const found = readAllFoundBonusWords().filter((p) => !slots || slots.includes(p.slot));
  const marker = readClearMarker();
  let token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
  if (!token && found.length > 0) {
    token = await useAuthStore.getState().ensurePlayerInitialized();
  }
  if (!token || readClearMarker() !== marker) return;

  const puzzles = found.map(({ slot, words }) => ({
    game: 'sanakenno' as const,
    puzzle_number: slot,
    words,
  }));
  try {
    const saved = await postSyncExtraWords(token, { puzzles }, slots !== undefined);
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
  if (pendingSlots.size === 0) return;
  const slots = [...pendingSlots];
  pendingSlots.clear();
  void syncBonusWords(slots);
}

/** Send a puzzle's bonus words soon, together with others found right after. */
export function queueBonusWordsSync(slot: number): void {
  pendingSlots.add(slot);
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
