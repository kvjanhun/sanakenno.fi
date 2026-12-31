import { useEffect, type RefObject } from 'react';
import { useUiStore } from './useUiStore.js';

/** iOS moves the page once more when the turn has ended. */
export const ROTATION_SETTLE_MS = 350;

const isTyping = () =>
  document.activeElement instanceof HTMLElement &&
  document.activeElement.matches('input, textarea, select');

/** A page that the player has zoomed is moved on purpose. */
const isMoved = () =>
  window.scrollY !== 0 ||
  (window.visualViewport?.scale === 1 && window.visualViewport.offsetTop !== 0);

/**
 * Puts the page back in its place after the phone is turned. The installed app on iOS can leave the
 * page scrolled by the height of the status bar, and then every tap lands beside the key under the
 * finger. The game fills the screen and never scrolls the page itself, so its place is always the top.
 */
export function useRotationReset(scrollRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    // While the player types in a dialog, the browser has scrolled the page to show the field
    const resetPage = () => {
      if (!isTyping()) window.scrollTo(0, 0);
    };
    const settle = () => {
      if (isMoved()) resetPage();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (isMoved()) resetPage();
      }, ROTATION_SETTLE_MS);
    };
    const handleRotation = () => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      // The board is drawn anew, so a letter held during the turn is never let go
      useUiStore.getState().setPressedHexIndex(null);
      resetPage();
      settle();
    };

    window.addEventListener('orientationchange', handleRotation);
    window.addEventListener('resize', settle);
    window.addEventListener('focusout', settle);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('orientationchange', handleRotation);
      window.removeEventListener('resize', settle);
      window.removeEventListener('focusout', settle);
    };
  }, [scrollRef]);
}
