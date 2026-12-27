import { recalcScore } from '@sanakenno/shared';
import { filterVisibleHintIds } from './hint-ids.js';
import { resolvePersistedElapsedMs, type PersistedPuzzleState } from './storage.js';

/** One tab's in-memory progress for a puzzle. */
export interface InMemoryProgress {
  foundWords: Iterable<string>;
  hintsUnlocked: Iterable<string>;
  scoreBeforeHints: number | null;
  elapsedMs: number;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** Words of a stored puzzle state; missing or malformed lists count as empty. */
export function storedWords(stored: PersistedPuzzleState | null): string[] {
  return stringList(stored?.foundWords);
}

/** Visible hints of a stored puzzle state; missing or malformed lists count as empty. */
export function storedHints(stored: PersistedPuzzleState | null): string[] {
  return filterVisibleHintIds(stringList(stored?.hintsUnlocked));
}

/** Union of stored and in-memory progress for the same puzzle; neither side ever loses anything. */
export function mergePuzzleProgress(
  stored: PersistedPuzzleState | null,
  memory: InMemoryProgress,
  allLetters: Set<string>,
): PersistedPuzzleState & { elapsedMs: number } {
  const foundWords = [...new Set([...storedWords(stored), ...memory.foundWords])];
  const hintsStored = storedHints(stored);
  const hintsInMemory = filterVisibleHintIds(memory.hintsUnlocked);
  const scoresBeforeHints = [
    hintsStored.length > 0 ? stored?.scoreBeforeHints : null,
    hintsInMemory.length > 0 ? memory.scoreBeforeHints : null,
  ].filter((score): score is number => typeof score === 'number');

  return {
    foundWords,
    score: recalcScore(foundWords, allLetters),
    hintsUnlocked: filterVisibleHintIds([...hintsStored, ...hintsInMemory]),
    elapsedMs: Math.max(
      stored ? resolvePersistedElapsedMs(stored) : 0,
      Math.max(0, Math.floor(memory.elapsedMs)),
    ),
    scoreBeforeHints: scoresBeforeHints.length > 0 ? Math.max(...scoresBeforeHints) : null,
  };
}
