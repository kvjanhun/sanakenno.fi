import { readClearMarker } from '../gameplay/clear-marker.js';
import { sendQuickDay } from '../player-sync/sync-quick-day.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { readQuickDay } from './quick-storage.js';

const DELAY_MS = 1_500;

/** Days that have changed since they were last sent. */
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let marker: string | null = null;

let saveRunning: () => void = () => undefined;
/** Set what saves a running try, called while the page is being left. */
export function onLeavingPage(save: () => void): void {
  saveRunning = save;
}

/** A day that waited when the progress was deleted is not sent, nor a player made for it. */
function dropDeleted(): void {
  if (readClearMarker() !== marker) pending.clear();
  marker = readClearMarker();
}

/** Send a stored day soon, or at once when the page is left. */
export function queueQuickDay(date: string): void {
  dropDeleted();
  pending.add(date);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flushQuickDays(), DELAY_MS);
}

/**
 * Send the waiting days. One that can't be sent waits for a connection, for the page to be left or
 * for the next pull, which compares every day.
 */
export async function flushQuickDays(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  dropDeleted();
  if (pending.size === 0) return;
  const dates = [...pending];
  pending.clear();
  const token = await useAuthStore.getState().ensurePlayerInitialized();
  if (!token) return dates.forEach((date) => pending.add(date));
  let changed = false;
  for (const date of dates) {
    const day = readQuickDay(date);
    if (!day) continue;
    try {
      if (await sendQuickDay(token, day)) changed = true;
    } catch {
      pending.add(date);
    }
  }
  if (changed) useAuthStore.getState().bumpSyncRevision();
}

/** The clock stops only after this event, and a closed page never gets that far. */
function leave(): void {
  saveRunning();
  void flushQuickDays();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') leave();
});
window.addEventListener('pagehide', leave);
window.addEventListener('online', () => void flushQuickDays());
