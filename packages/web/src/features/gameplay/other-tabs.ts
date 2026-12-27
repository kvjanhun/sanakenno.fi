import { PROGRESS_CLEARED_AT_KEY } from './clear-marker.js';

/**
 * Call `onChange` whenever another tab may have changed this tab's puzzle: its slot key or the
 * clear marker was written, or this page is shown again after possibly missing those events.
 */
export function watchOtherTabs(currentStateKey: () => string | null, onChange: () => void): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('storage', (event) => {
    if (event.key === null) return;
    if (event.key === PROGRESS_CLEARED_AT_KEY || event.key === currentStateKey()) onChange();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') onChange();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) onChange();
  });
}
