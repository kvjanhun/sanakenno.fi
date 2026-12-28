import { useCallback, useEffect, useRef, type PointerEvent, type RefObject } from 'react';

const LONG_PRESS_MS = 400;

export interface PressAction {
  onAction: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
}

/**
 * Handlers for a game key: it acts on press, a mouse press does not move focus, and the click that
 * follows a press is ignored. A click alone, from the keyboard, acts too.
 */
export function usePressAction({ onAction, onLongPress, disabled = false }: PressAction) {
  const handledByPointerRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled) clearLongPressTimer();
    return clearLongPressTimer;
  }, [disabled, clearLongPressTimer]);

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>): void => {
    if (disabled) return;
    e.preventDefault();
    if (e.button !== 0) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    handledByPointerRef.current = true;
    onAction();
    if (onLongPress) {
      clearLongPressTimer();
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null;
        onLongPress();
      }, LONG_PRESS_MS);
    }
  };

  const handlePointerAbort = (): void => {
    clearLongPressTimer();
    handledByPointerRef.current = false;
  };

  const handleClick = (): void => {
    if (disabled) return;
    if (handledByPointerRef.current) {
      handledByPointerRef.current = false;
      return;
    }
    onAction();
  };

  return {
    disabled,
    onPointerDown: handlePointerDown,
    onPointerUp: clearLongPressTimer,
    onPointerCancel: handlePointerAbort,
    onPointerLeave: handlePointerAbort,
    onClick: handleClick,
  };
}

/** Stops a touch on the element from scrolling, zooming or selecting. */
export function usePreventTouch<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  const preventTouch = useCallback((e: TouchEvent) => e.preventDefault(), []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener('touchstart', preventTouch, { passive: false });
    return () => el.removeEventListener('touchstart', preventTouch);
  }, [preventTouch]);
  return ref;
}
