import { recalcScore, type PuzzleResponse } from '@sanakenno/shared';
import { readClearMarker } from './clear-marker.js';
import { findValidWords } from './hash.js';
import { mergePuzzleProgress, storedHints, storedWords } from './progress-merge.js';
import { recordBoardStats, statsElapsedMs } from './progress-stats.js';
import { puzzleStateKey, readSavedPuzzleState, saveToStorage } from './storage.js';
import type { GameState } from './useGameStore.js';
import { useUiStore } from './useUiStore.js';

type BoardProgress = Pick<
  GameState,
  'foundWords' | 'score' | 'hintsUnlocked' | 'scoreBeforeHints' | 'elapsedMs'
>;

/** The game store, reached lazily because it is created with the functions below. */
interface BoardStore {
  getState: () => GameState;
  setState: (update: (state: GameState) => Partial<GameState>) => void;
}

export interface BoardStorage {
  dropClearedBoard: () => boolean;
  saveState: () => void;
  loadState: () => Promise<void>;
  absorbStoredProgress: () => Promise<void>;
}

function puzzleLetters(puzzle: PuzzleResponse): Set<string> {
  return new Set([puzzle.center, ...puzzle.letters]);
}

export function emptyProgress(): BoardProgress {
  return {
    foundWords: new Set<string>(),
    score: 0,
    hintsUnlocked: new Set<string>(),
    scoreBeforeHints: null,
    elapsedMs: 0,
  };
}

/**
 * Keeps the board and `sanakenno_state_<slot>` in step while other tabs write the same key.
 * Progress is always a union of both sides, except that deleting it empties every tab's board.
 */
export function createBoardStorage({ getState, setState }: BoardStore): BoardStorage {
  /** Clear marker the in-memory board was loaded under. */
  let boardMarker: string | null = null;
  /** Counts `loadState` runs, so an older run stops once a newer one has started. */
  let loadRun = 0;

  /** Replace the board and make the play timer restart from its elapsed time. */
  const replaceBoard = (board: BoardProgress): void => {
    setState((s) => ({ ...board, timerEpoch: s.timerEpoch + 1 }));
  };

  /** Empty the board if progress was deleted, in any tab, since the board was loaded. */
  const emptyClearedBoard = (): boolean => {
    const marker = readClearMarker();
    if (marker === boardMarker) return false;
    boardMarker = marker;
    replaceBoard(emptyProgress());
    return true;
  };

  /** Empty a cleared board at once, then load whatever has been saved since. */
  const dropClearedBoard = (): boolean => {
    if (!emptyClearedBoard()) return false;
    void loadState();
    return true;
  };

  const saveState = (): void => {
    if (dropClearedBoard()) return;
    const state = getState();
    if (!state.puzzle) return;
    const slot = state.puzzle.puzzle_number;
    saveToStorage(
      puzzleStateKey(slot),
      mergePuzzleProgress(readSavedPuzzleState(slot), state, puzzleLetters(state.puzzle)),
    );
  };

  const loadState = async (): Promise<void> => {
    const run = ++loadRun;
    emptyClearedBoard();
    const { puzzle, foundWords: wordsAtStart, hintsUnlocked: hintsAtStart } = getState();
    if (!puzzle) return;
    const slot = puzzle.puzzle_number;
    const resetBoard = (): void => {
      replaceBoard(emptyProgress());
      useUiStore.getState().setHintsHidden(true);
    };

    const saved = readSavedPuzzleState(slot);
    if (!saved) return resetBoard();
    const checked = storedWords(saved);
    const valid = await findValidWords(checked, puzzle.word_hashes);
    if (getState().puzzle !== puzzle || run !== loadRun) return;
    if (emptyClearedBoard()) return loadState();
    const latest = readSavedPuzzleState(slot);
    if (!latest) return resetBoard();

    // Any tab may have saved more while the words were hashed. Take only the words proved invalid
    // out of what is stored now, and keep what this tab has accepted since.
    const invalid = new Set(checked.filter((w) => !valid.has(w)));
    const memory = getState();
    const allLetters = puzzleLetters(puzzle);
    const acceptedSince = [...memory.foundWords].filter((w) => !wordsAtStart.has(w));
    const merged = mergePuzzleProgress(
      { ...latest, foundWords: storedWords(latest).filter((w) => !invalid.has(w)) },
      {
        foundWords: acceptedSince,
        hintsUnlocked: [...memory.hintsUnlocked].filter((id) => !hintsAtStart.has(id)),
        scoreBeforeHints: memory.scoreBeforeHints,
        elapsedMs: Math.max(memory.elapsedMs, statsElapsedMs(slot)),
      },
      allLetters,
    );
    if (JSON.stringify(merged) !== JSON.stringify(latest)) {
      saveToStorage(puzzleStateKey(slot), merged);
    }

    // Stored words that this run has not hashed are left for `absorbStoredProgress`.
    for (const word of acceptedSince) valid.add(word);
    const foundWords = merged.foundWords.filter((w) => valid.has(w));
    const board: BoardProgress = {
      foundWords: new Set(foundWords),
      score: recalcScore(foundWords, allLetters),
      hintsUnlocked: new Set(merged.hintsUnlocked),
      scoreBeforeHints: merged.scoreBeforeHints,
      elapsedMs: merged.elapsedMs,
    };
    replaceBoard(board);
    useUiStore.getState().setHintsHidden(board.hintsUnlocked.size === 0);
    recordBoardStats(puzzle, allLetters, board);
    await absorbStoredProgress();
  };

  const absorbStoredProgress = async (): Promise<void> => {
    const { puzzle } = getState();
    if (!puzzle) return;
    const checked = new Set<string>();
    const valid = new Set<string>();

    // Each hashing round ends by starting over, so that what is applied is one stored snapshot
    // with every word checked, read under the current puzzle and clear marker.
    for (;;) {
      if (dropClearedBoard()) return;
      const state = getState();
      const stored = readSavedPuzzleState(puzzle.puzzle_number);
      if (state.puzzle !== puzzle || !stored) return;

      const missing = storedWords(stored).filter((w) => !state.foundWords.has(w));
      const unchecked = missing.filter((w) => !checked.has(w));
      if (unchecked.length > 0) {
        for (const word of await findValidWords(unchecked, puzzle.word_hashes)) valid.add(word);
        for (const word of unchecked) checked.add(word);
        continue;
      }

      const hasNewWord = missing.some((w) => valid.has(w));
      const hasNewHint = storedHints(stored).some((id) => !state.hintsUnlocked.has(id));
      if (!hasNewWord && !hasNewHint) return;

      const allLetters = puzzleLetters(puzzle);
      const merged = mergePuzzleProgress(
        {
          ...stored,
          foundWords: storedWords(stored).filter((w) => state.foundWords.has(w) || valid.has(w)),
        },
        state,
        allLetters,
      );
      const absorbed = {
        foundWords: new Set(merged.foundWords),
        score: merged.score,
        hintsUnlocked: new Set(merged.hintsUnlocked),
        scoreBeforeHints: merged.scoreBeforeHints,
      };
      setState(() => absorbed);
      recordBoardStats(puzzle, allLetters, { ...absorbed, elapsedMs: state.elapsedMs });
      return;
    }
  };

  return { dropClearedBoard, saveState, loadState, absorbStoredProgress };
}
