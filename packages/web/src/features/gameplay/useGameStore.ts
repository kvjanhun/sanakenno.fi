import { create } from 'zustand';
import {
  buildShareText,
  getHelsinkiDateString,
  isPangram,
  MAX_WORD_LENGTH,
  rankForScore,
  scoreWord,
  type PuzzleResponse,
} from '@sanakenno/shared';
import { postFailedGuess } from '../../api/client.js';
import { handleBonusWordFound } from '../bonus-words/bonus-effects.js';
import { recordRecentWord, resetRecentWordOrder } from '../bonus-words/recent-order.js';
import { useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { createBoardStorage, emptyProgress } from './board-storage.js';
import { handleAcceptedWordEffects, handleHintUnlockedEffects } from './gameplay-effects.js';
import { hashWord } from './hash.js';
import { filterVisibleHintIds, isVisibleHintId } from './hint-ids.js';
import { watchOtherTabs } from './other-tabs.js';
import { storedWords } from './progress-merge.js';
import { isPuzzleRevealed, puzzleStateKey, readSavedPuzzleState, shareText } from './storage.js';
import { useUiStore } from './useUiStore.js';

export type Puzzle = PuzzleResponse;

export interface GameState {
  puzzle: Puzzle | null;
  outerLetters: string[];
  currentWord: string;
  /** The last word sent on this board, accepted or not, for `recallWord`. Not saved. */
  lastSubmittedWord: string | null;
  foundWords: Set<string>;
  score: number;
  hintsUnlocked: Set<string>;
  scoreBeforeHints: number | null;
  elapsedMs: number;
  timerEpoch: number;

  allLetters: () => Set<string>;
  wordHashSet: () => Set<string>;
  rank: () => string;
  recentFoundWords: () => string[];
  sortedFoundWords: () => string[];

  loadPuzzle: (puzzle: Puzzle) => Promise<void>;
  addLetter: (letter: string) => void;
  deleteLetter: () => void;
  clearWord: () => void;
  /** Put the last submitted word in place of the typed one. */
  recallWord: () => void;
  shuffleLetters: () => void;
  submitWord: () => Promise<void>;
  unlockHint: (id: string) => void;
  tickTimer: (elapsedMs: number) => void;
  saveState: () => void;
  loadState: () => Promise<void>;
  /** Add progress another tab has stored for this puzzle to the board, without disturbing play. */
  absorbStoredProgress: () => Promise<void>;
  copyStatus: () => Promise<void>;
  reset: () => void;
}

let liveElapsedMsReader: (() => number) | null = null;

/** Register the active `useGameTimer` reader so word/hint submissions capture live foreground time. */
export function setLiveElapsedMsReader(reader: (() => number) | null): void {
  liveElapsedMsReader = reader;
}

function readCurrentElapsedMs(storedElapsedMs: number): number {
  const live = liveElapsedMsReader ? liveElapsedMsReader() : storedElapsedMs;
  return Math.max(storedElapsedMs, Number.isFinite(live) && live > 0 ? Math.floor(live) : 0);
}

const boardStorage = createBoardStorage({
  getState: () => useGameStore.getState(),
  setState: (update) => useGameStore.setState(update),
});

export function fisherYatesShuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

/** Show why a word was not accepted: `error` if it breaks the rules, otherwise `notice`. */
function rejectWord(
  msg: string,
  type: 'error' | 'notice',
  resubmittedWord: string | null = null,
): void {
  const ui = useUiStore.getState();
  ui.showToast(msg, type, 2000, '', 'ok', () => {
    if (useUiStore.getState().wordRejected) {
      useUiStore.getState().clearWordRejection();
      useGameStore.setState({ currentWord: '' });
    }
  });
  // After the message, because a new message ends the highlight of the previous word
  ui.triggerWordShake(resubmittedWord);
}

export const useGameStore = create<GameState>()((set, get) => ({
  puzzle: null,
  outerLetters: [],
  currentWord: '',
  lastSubmittedWord: null,
  ...emptyProgress(),
  timerEpoch: 0,

  allLetters: () => {
    const { puzzle, outerLetters } = get();
    const s = new Set<string>(outerLetters);
    if (puzzle) s.add(puzzle.center);
    return s;
  },
  wordHashSet: () => new Set<string>(get().puzzle?.word_hashes ?? []),
  rank: () => rankForScore(get().score, get().puzzle?.max_score ?? 0),
  recentFoundWords: () => [...get().foundWords].reverse(),
  sortedFoundWords: () => [...get().foundWords].sort((a, b) => a.localeCompare(b, 'fi')),

  loadPuzzle: async (data: Puzzle) => {
    const prev = get();
    if (prev.puzzle && liveElapsedMsReader) {
      const live = readCurrentElapsedMs(prev.elapsedMs);
      if (live > prev.elapsedMs) {
        set({ elapsedMs: live });
        get().saveState();
      }
    }
    void useAuthStore.getState().flushPendingSync();
    resetRecentWordOrder();
    useUiStore.getState().setCelebration(null);
    useUiStore.getState().clearWordRejection();
    useUiStore.getState().resetGuessNudge();
    useUiStore.getState().setHintsHidden(true);
    set({
      puzzle: data,
      outerLetters: data.letters.filter((l) => l !== data.center),
      currentWord: '',
      lastSubmittedWord: null,
      ...emptyProgress(),
    });
    await get().loadState();
  },

  addLetter: (letter: string) => {
    const ui = useUiStore.getState();
    if (ui.wordRejected) {
      ui.clearWordRejection();
      set({ currentWord: letter });
      return;
    }
    set((s) =>
      s.currentWord.length >= MAX_WORD_LENGTH ? s : { currentWord: s.currentWord + letter },
    );
  },

  deleteLetter: () => {
    const ui = useUiStore.getState();
    if (ui.wordRejected) {
      ui.clearWordRejection();
      set({ currentWord: '' });
      return;
    }
    set((s) => ({ currentWord: s.currentWord.slice(0, -1) }));
  },

  clearWord: () => {
    const ui = useUiStore.getState();
    if (ui.wordRejected) {
      ui.clearWordRejection();
    }
    set({ currentWord: '' });
  },

  recallWord: () => {
    const { lastSubmittedWord } = get();
    if (lastSubmittedWord === null) return;
    useUiStore.getState().clearWordRejection();
    set({ currentWord: lastSubmittedWord });
  },

  shuffleLetters: () => {
    useUiStore.getState().triggerShuffleSpin();
    set((s) => ({ outerLetters: fisherYatesShuffle(s.outerLetters) }));
  },

  submitWord: async () => {
    boardStorage.dropClearedBoard();
    const state = get();
    const { puzzle, currentWord, foundWords } = state;
    if (!puzzle) return;
    if (currentWord) set({ lastSubmittedWord: currentWord });

    const normalized = currentWord.toLowerCase().replace(/-/g, '');
    if (normalized.length < 4) return rejectWord('Liian lyhyt!', 'error');
    if (!normalized.includes(puzzle.center)) {
      return rejectWord(`Kirjain '${puzzle.center.toUpperCase()}' puuttuu!`, 'error');
    }

    const validLetters = state.allLetters();
    for (const ch of normalized) {
      if (!validLetters.has(ch)) return rejectWord('Käytä vain annettuja kirjaimia!', 'error');
    }
    if (foundWords.has(normalized)) return rejectWord('Löysit jo tämän!', 'notice', normalized);

    await get().absorbStoredProgress();
    const wordHash = await hashWord(normalized);
    boardStorage.dropClearedBoard();
    const fresh = get();
    if (!fresh.puzzle || fresh.puzzle.puzzle_number !== puzzle.puzzle_number) return;

    const isValid = fresh.wordHashSet().has(wordHash);
    const isStored = storedWords(readSavedPuzzleState(puzzle.puzzle_number)).includes(normalized);
    if (fresh.foundWords.has(normalized) || (isValid && isStored)) {
      void get().absorbStoredProgress();
      // A double Enter submits the same word twice; the first one has already cleared the input.
      if (fresh.currentWord === currentWord) rejectWord('Löysit jo tämän!', 'notice', normalized);
      return;
    }

    if (!isValid) {
      const bonusPuzzle = { game: 'sanakenno' as const, number: fresh.puzzle.puzzle_number };
      const bonus = useBonusWordsStore.getState().submit(bonusPuzzle, normalized, wordHash);
      if (bonus === 'repeat') {
        // A double Enter submits the same word twice, as above.
        if (fresh.currentWord === currentWord) {
          rejectWord('Löysit jo tämän!', 'notice', normalized);
        }
        return;
      }
      if (bonus === 'found') {
        handleBonusWordFound(bonusPuzzle, normalized, fresh.allLetters());
        set({ currentWord: '' });
        return;
      }
      if (!isPuzzleRevealed(fresh.puzzle.puzzle_number)) {
        postFailedGuess({
          word: normalized,
          date:
            useUiStore.getState().viewingPuzzleDate ?? fresh.puzzle.date ?? getHelsinkiDateString(),
        });
      }
      const ui = useUiStore.getState();
      const fails = ui.recordFailedGuess();
      const visibleHintsUnlocked = filterVisibleHintIds(fresh.hintsUnlocked);
      const todayHelsinki = getHelsinkiDateString();
      const shouldNudge =
        fails === 3 &&
        ui.canShowHintNudge(todayHelsinki) &&
        ui.hintsHidden &&
        fresh.foundWords.size >= 1 &&
        visibleHintsUnlocked.length === 0 &&
        fresh.score * 100 < 40 * fresh.puzzle.max_score;
      if (shouldNudge) {
        ui.showHintNudge({ recordDate: todayHelsinki });
      }
      return rejectWord('Ei sanakirjassa', 'notice');
    }

    const freshValidLetters = fresh.allLetters();
    const pts = scoreWord(normalized, freshValidLetters);
    const pangram = isPangram(normalized, freshValidLetters);
    const newFoundWords = new Set(fresh.foundWords).add(normalized);
    const newScore = fresh.score + pts;
    const previousRank = rankForScore(fresh.score, fresh.puzzle.max_score);
    const newRank = rankForScore(newScore, fresh.puzzle.max_score);
    const visibleHintsUnlocked = filterVisibleHintIds(fresh.hintsUnlocked);
    const bestNoHintScore =
      visibleHintsUnlocked.length === 0 ? newScore : (fresh.scoreBeforeHints ?? 0);

    const currentElapsedMs = readCurrentElapsedMs(fresh.elapsedMs);
    useUiStore.getState().clearWordRejection();
    useUiStore.getState().resetGuessNudge();
    recordRecentWord(normalized);
    set({
      foundWords: newFoundWords,
      score: newScore,
      currentWord: '',
      elapsedMs: currentElapsedMs,
    });
    get().saveState();

    handleAcceptedWordEffects({
      normalized,
      pts,
      pangram,
      newFoundWords,
      previousScore: fresh.score,
      newScore,
      previousRank,
      newRank,
      visibleHintsUnlocked,
      bestNoHintScore,
      validLetters: freshValidLetters,
      puzzle: fresh.puzzle,
      elapsedMs: currentElapsedMs,
      scoreBeforeHints: fresh.scoreBeforeHints,
      foundWords: fresh.foundWords,
    });
  },

  unlockHint: (id: string) => {
    boardStorage.dropClearedBoard();
    const state = get();
    if (!state.puzzle || !isVisibleHintId(id) || state.hintsUnlocked.has(id)) return;
    const wasFirstHint = filterVisibleHintIds(state.hintsUnlocked).length === 0;
    const nextHints = new Set(state.hintsUnlocked).add(id);
    const nextScoreBeforeHints = wasFirstHint ? state.score : state.scoreBeforeHints;
    const currentElapsedMs = readCurrentElapsedMs(state.elapsedMs);

    useUiStore.getState().setHintsHidden(false);
    set({
      hintsUnlocked: nextHints,
      elapsedMs: currentElapsedMs,
      ...(wasFirstHint ? { scoreBeforeHints: state.score } : {}),
    });
    get().saveState();

    handleHintUnlockedEffects({
      puzzle: state.puzzle,
      foundWords: state.foundWords,
      score: state.score,
      visibleHintsUnlocked: filterVisibleHintIds(nextHints),
      scoreBeforeHints: nextScoreBeforeHints,
      elapsedMs: currentElapsedMs,
      validLetters: state.allLetters(),
      wasFirstHint,
    });
  },

  tickTimer: (elapsedMs: number) => {
    const nextElapsed = Math.max(get().elapsedMs, Math.max(0, Math.floor(elapsedMs)));
    set({ elapsedMs: nextElapsed });
    get().saveState();
  },

  saveState: boardStorage.saveState,
  loadState: boardStorage.loadState,
  absorbStoredProgress: boardStorage.absorbStoredProgress,

  copyStatus: async () => {
    const { puzzle, score, hintsUnlocked, scoreBeforeHints } = get();
    if (!puzzle) return;
    const text = buildShareText({
      displayNumber: puzzle.display_number,
      score,
      maxScore: puzzle.max_score,
      hintsUnlocked,
      scoreBeforeHints,
    });
    if ((await shareText(text)) === 'clipboard') {
      useUiStore.getState().setShareCopied(true);
      setTimeout(() => useUiStore.getState().setShareCopied(false), 2000);
    }
  },

  reset: () => {
    resetRecentWordOrder();
    useUiStore.getState().resetUi();
    set((s) => ({
      puzzle: null,
      outerLetters: [],
      currentWord: '',
      lastSubmittedWord: null,
      ...emptyProgress(),
      timerEpoch: s.timerEpoch + 1,
    }));
  },
}));

useAuthStore.subscribe((state, prevState) => {
  if (state.syncRevision !== prevState.syncRevision) {
    void useGameStore.getState().loadState();
  }
});

watchOtherTabs(
  () => {
    const { puzzle } = useGameStore.getState();
    return puzzle && puzzleStateKey(puzzle.puzzle_number);
  },
  () => void useGameStore.getState().absorbStoredProgress(),
);
