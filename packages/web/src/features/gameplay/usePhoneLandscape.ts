import { useSyncExternalStore } from 'react';

/**
 * A phone on its side in the installed app. The width leaves out an upright phone whose keyboard
 * makes the page wider than it is high, and the pointer leaves out a low window on a computer.
 */
export const PHONE_LANDSCAPE_QUERY =
  '(display-mode: standalone) and (orientation: landscape) and (min-width: 560px) and (max-height: 500px) and (pointer: coarse)';

const getQuery = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_LANDSCAPE_QUERY) : null;

function subscribe(onChange: () => void): () => void {
  const query = getQuery();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

/** Whether the game is shown in its two-column layout for a phone on its side. */
export function usePhoneLandscape(): boolean {
  return useSyncExternalStore(subscribe, () => getQuery()?.matches ?? false);
}
