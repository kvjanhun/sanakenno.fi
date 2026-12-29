import { useCallback, useEffect, useRef } from 'react';
import { revealElement } from './AdminPrimitives.js';

const FORM_ID = 'manual-puzzle-form';

/**
 * Brings the manual form into view, and once more when the puzzle arrives: the controls above the
 * form grow then and push it down. `cancel` drops that second time.
 */
export function useFormReveal(loadedPuzzle: unknown) {
  const pending = useRef(false);

  useEffect(() => {
    if (!loadedPuzzle || !pending.current) return;
    pending.current = false;
    revealElement(FORM_ID);
  }, [loadedPuzzle]);

  const reveal = useCallback(() => {
    pending.current = true;
    revealElement(FORM_ID);
  }, []);
  const cancel = useCallback(() => {
    pending.current = false;
  }, []);

  return { revealForm: reveal, cancelFormReveal: cancel };
}
