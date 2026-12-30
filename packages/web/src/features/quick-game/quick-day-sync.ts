import { readClearMarker } from '../gameplay/clear-marker.js';
import { sendQuickDay } from '../player-sync/sync-quick-day.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { readQuickDay } from './quick-storage.js';

const DELAY_MS = 1_500;

/** Days whose stored try has changed since it was last sent. */
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let marker: string | null = null;

let saveRunning: () => void = () => undefined;
/** Set what saves and queues a running try, called while the page is being left. */
export function onLeavingPage(save: () => void): void {
  saveRunning = save;
}

/** Send the stored first try of a day soon, or at once when the page is left. */
export function queueQuickDay(date: string): void {
  if (readClearMarker() !== marker) pending.clear();
  marker = readClearMarker();
  pending.add(date);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flushQuickDays(), DELAY_MS);
}

/** A try that can't be sent now goes with the next pull, which compares every day. */
export async function flushQuickDays(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  if (pending.size === 0) return;
  const dates = [...pending];
  pending.clear();
  const token = await useAuthStore.getState().ensurePlayerInitialized();
  if (!token) return;
  let changed = false;
  for (const date of dates) {
    const day = readQuickDay(date);
    if (day && (await sendQuickDay(token, day).catch(() => false))) changed = true;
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
