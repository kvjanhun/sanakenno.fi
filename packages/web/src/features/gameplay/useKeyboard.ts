import { useEffect, useRef } from 'react';

export interface UseKeyboardOptions {
  /** Called when a valid letter key (a-z, ä, ö, hyphen) is pressed. */
  onLetter: (key: string) => void;
  /** Called when Backspace is pressed. */
  onBackspace: () => void;
  /** Called when Ctrl+Backspace or Meta+Backspace is pressed to clear the word. */
  onClearWord?: () => void;
  /** Called when Enter is pressed. */
  onEnter: () => void;
  /** Called when Space is pressed to shuffle outer letters. */
  onShuffle?: () => void;
  /** Called when Escape is pressed. */
  onEscape: () => void;
  /** When false, all keyboard events except Escape are ignored. */
  enabled: boolean;
}

/** Finnish letter pattern: a-z plus å, ä, ö, and hyphen. */
const LETTER_PATTERN = /^[a-zåäö-]$/;

const INTERACTIVE_SELECTOR = 'button, [role="button"], a[href], select';

/**
 * Drop focus left on a control, such as the header button that opened a now closed modal, so the
 * next Enter/Space submits the word or shuffles instead of activating it.
 */
function releaseFocus(): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement || focused instanceof SVGElement) focused.blur();
}

/**
 * Attach a global keydown listener for Finnish puzzle input.
 */
export function useKeyboard(options: UseKeyboardOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    function handleKeydown(e: KeyboardEvent) {
      const opts = optionsRef.current;

      if (e.key === 'Escape') {
        opts.onEscape();
        return;
      }

      if (!opts.enabled) return;

      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      const isInteractiveTarget = Boolean(target?.closest?.(INTERACTIVE_SELECTOR));
      // A focused hex survives deletions so a keyboard-only player keeps their place.
      const releaseOnDelete = isInteractiveTarget && !target?.closest('[data-hex-center]');

      if ((e.metaKey || e.ctrlKey) && !e.altKey && key === 'backspace') {
        e.preventDefault();
        if (releaseOnDelete) releaseFocus();
        opts.onClearWord?.();
        return;
      }

      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (key === 'enter') {
        if (isInteractiveTarget) return;
        e.preventDefault();
        if (!e.repeat) opts.onEnter();
      } else if (key === ' ' || key === 'spacebar') {
        if (isInteractiveTarget) return;
        e.preventDefault();
        if (!e.repeat) opts.onShuffle?.();
      } else if (key === 'backspace') {
        e.preventDefault();
        if (releaseOnDelete) releaseFocus();
        opts.onBackspace();
      } else if (LETTER_PATTERN.test(key)) {
        if (isInteractiveTarget) releaseFocus();
        opts.onLetter(key);
      }
    }

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, []);
}
