import {
  getHelsinkiDateString,
  rankForScore,
  STATS_STORAGE_KEY,
  type PlayerStats,
  type PuzzleResponse,
} from '@sanakenno/shared';
import { loadFromStorage, recordLocalStatsUpdate } from './storage.js';
import { useUiStore } from './useUiStore.js';

/** Play time in the local stats record of a puzzle, or 0 without one. */
export function statsElapsedMs(puzzleNumber: number): number {
  const stats = loadFromStorage<PlayerStats>(STATS_STORAGE_KEY);
  return stats?.records.find((r) => r.puzzle_number === puzzleNumber)?.elapsed_ms ?? 0;
}

/** Bring the local stats record up to date with a board that was read from storage. */
export function recordBoardStats(
  puzzle: PuzzleResponse,
  allLetters: Set<string>,
  board: {
    foundWords: Set<string>;
    score: number;
    hintsUnlocked: Set<string>;
    scoreBeforeHints: number | null;
    elapsedMs: number;
  },
): void {
  const { foundWords, score, hintsUnlocked } = board;
  if (foundWords.size === 0) return;
  const today = getHelsinkiDateString();
  const viewingDate = useUiStore.getState().viewingPuzzleDate;

  recordLocalStatsUpdate({
    puzzleNumber: puzzle.puzzle_number,
    dateStr: viewingDate ?? puzzle.date ?? today,
    rank: rankForScore(score, puzzle.max_score),
    score,
    maxScore: puzzle.max_score,
    foundWords,
    validLetters: allLetters,
    hintsUsed: hintsUnlocked.size,
    elapsedMs: board.elapsedMs,
    bestNoHintScore: hintsUnlocked.size === 0 ? score : (board.scoreBeforeHints ?? 0),
    isDaily: viewingDate === null && (puzzle.date ? puzzle.date === today : true),
  });
}
