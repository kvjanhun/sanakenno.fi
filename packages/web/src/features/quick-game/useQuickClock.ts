import { useEffect, useState } from 'react';
import { useQuickGameStore } from './useQuickGameStore.js';

const TICK_MS = 100;
/** The press that brings the player back still meets the pause screen and its button. */
const RETURN_MS = 150;

/** Whether the page is hidden or another window is active. */
export function useIsAway(): boolean {
  const [away, setAway] = useState(() => document.hidden);
  useEffect(() => {
    let returning: number | undefined;
    let held = false;
    const wait = () => {
      window.clearTimeout(returning);
      returning = undefined;
    };
    const leave = () => {
      wait();
      held = false;
      setAway(true);
    };
    const comeBack = () => {
      if (document.hidden) return leave();
      if (held) return;
      wait();
      returning = window.setTimeout(() => {
        returning = undefined;
        setAway(false);
      }, RETURN_MS);
    };
    const hold = () => {
      if (returning === undefined) return;
      held = true;
      wait();
    };
    const release = () => {
      if (!held) return;
      held = false;
      comeBack();
    };
    window.addEventListener('pointerdown', hold);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    document.addEventListener('visibilitychange', comeBack);
    window.addEventListener('blur', leave);
    window.addEventListener('pagehide', leave);
    window.addEventListener('focus', comeBack);
    window.addEventListener('pageshow', comeBack);
    return () => {
      wait();
      window.removeEventListener('pointerdown', hold);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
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
