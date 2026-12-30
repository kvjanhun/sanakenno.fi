import { useEffect, useState } from 'react';
import { useQuickGameStore } from './useQuickGameStore.js';

const TICK_MS = 100;

/** Whether the page is hidden or another window is active. */
export function useIsAway(): boolean {
  const [away, setAway] = useState(() => document.hidden);
  useEffect(() => {
    const leave = () => setAway(true);
    const comeBack = () => setAway(document.hidden);
    document.addEventListener('visibilitychange', comeBack);
    window.addEventListener('blur', leave);
    window.addEventListener('pagehide', leave);
    window.addEventListener('focus', comeBack);
    window.addEventListener('pageshow', comeBack);
    return () => {
      document.removeEventListener('visibilitychange', comeBack);
      window.removeEventListener('blur', leave);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('focus', comeBack);
      window.removeEventListener('pageshow', comeBack);
    };
  }, []);
  return away;
}

/** Add time to the game while `running`. */
export function useQuickClock(running: boolean): void {
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      useQuickGameStore.getState().tick(now - last);
      last = now;
    };
    const id = window.setInterval(tick, TICK_MS);
    return () => {
      window.clearInterval(id);
      tick();
      useQuickGameStore.getState().pause();
    };
  }, [running]);
}
