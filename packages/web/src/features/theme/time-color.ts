import { useLayoutEffect } from 'react';

/** Green with this much time or more, yellow in the middle, and red when the time is up. */
const GREEN_SECONDS = 60;
const YELLOW_SECONDS = 30;

const percent = (share: number) => `${(Math.min(1, Math.max(0, share)) * 100).toFixed(1)}%`;

/** How much green there is in the yellow, and how much red over both. Used in rank-colors.css. */
export function timeShares(secondsLeft: number): Record<string, string> {
  return {
    '--time-green': percent((secondsLeft - YELLOW_SECONDS) / (GREEN_SECONDS - YELLOW_SECONDS)),
    '--time-red': percent(1 - secondsLeft / YELLOW_SECONDS),
  };
}

/**
 * The color of "Pelin mukaan" follows the whole seconds on the clock while the calling view is on
 * screen, and the rank again after it. An own color overrides both.
 */
export function useTimeColor(secondsLeft: number): void {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-time-color', '');
    for (const [name, share] of Object.entries(timeShares(secondsLeft))) {
      root.style.setProperty(name, share);
    }
  }, [secondsLeft]);
  useLayoutEffect(
    () => () => {
      const root = document.documentElement;
      root.removeAttribute('data-time-color');
      for (const name of Object.keys(timeShares(0))) root.style.removeProperty(name);
    },
    [],
  );
}
