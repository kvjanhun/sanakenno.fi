import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';

export const PREFERENCES_UPDATED_AT_KEY = 'sanakenno_preferences_updated_at';

/** When the stored palette was picked. Missing while an app version without it stored the palette. */
export const THEME_CHOSEN_AT_STORAGE_KEY = 'sanakenno_theme_chosen_at';

/**
 * Stamp the preferences as changed now. The palette keeps its own time: one stored without it was
 * picked by the previous change at the latest.
 */
export function stampPreferencesChanged(now = new Date().toISOString()): void {
  const previous = loadFromStorage<string>(PREFERENCES_UPDATED_AT_KEY) ?? new Date(0).toISOString();
  if (!loadFromStorage<string>(THEME_CHOSEN_AT_STORAGE_KEY)) {
    saveToStorage(THEME_CHOSEN_AT_STORAGE_KEY, previous);
  }
  saveToStorage(PREFERENCES_UPDATED_AT_KEY, now);
}

let onPreferenceChangedCallback: (() => void) | null = null;

/** Register an optional callback invoked when local palette/theme preferences change. */
export function registerPreferenceSyncCallback(cb: (() => void) | null): void {
  onPreferenceChangedCallback = cb;
}

/** Notify the registered sync listener that local palette/theme preferences changed. */
export function notifyPreferenceChanged(): void {
  onPreferenceChangedCallback?.();
}
