import { useMemo } from 'react';
import {
  deriveHintData,
  type DerivedHintData,
  type PairEntry,
  type SuffixEntry,
} from '@sanakenno/shared';
import { useGameStore } from './useGameStore.js';

export { type DerivedHintData, type PairEntry, type SuffixEntry };

/** A matrix cell with this many words left or more has the strongest shade in moni. */
export const STRONGEST_SHADE_WORDS = 6;

/**
 * Subscribe to the Zustand game store and return memoised derived hint data.
 */
export function useHintData(): DerivedHintData | null {
  const puzzle = useGameStore((s) => s.puzzle);
  const foundWords = useGameStore((s) => s.foundWords);

  return useMemo(() => {
    if (!puzzle) return null;
    const allLetters = new Set<string>([puzzle.center, ...puzzle.letters]);
    return deriveHintData(puzzle.hint_data, foundWords, allLetters);
  }, [puzzle, foundWords]);
}
