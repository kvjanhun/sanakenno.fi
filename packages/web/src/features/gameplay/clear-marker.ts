import { getRawStorage, setRawStorage } from './storage.js';

/** Changes every time local progress is deleted, so every open tab can tell its own copy is void. */
export const PROGRESS_CLEARED_AT_KEY = 'sanakenno_progress_cleared_at';

export function readClearMarker(): string | null {
  return getRawStorage(PROGRESS_CLEARED_AT_KEY);
}

/** Tell every open tab, including ones that miss the `storage` event, that progress was deleted. */
export function writeClearMarker(): void {
  setRawStorage(PROGRESS_CLEARED_AT_KEY, `${Date.now()}-${Math.random().toString(36).slice(2)}`);
}
