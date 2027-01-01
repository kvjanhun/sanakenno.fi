import { create } from 'zustand';
import { findValidWords } from '../gameplay/hash.js';
import { watchOtherTabs } from '../gameplay/other-tabs.js';
import {
  bonusStateKey,
  readFoundBonusWords,
  saveFoundBonusWords,
  type BonusPuzzle,
} from './bonus-storage.js';

export type BonusResult = 'found' | 'repeat' | 'unknown';

export interface BonusWordsState {
  puzzle: BonusPuzzle | null;
  hashes: ReadonlySet<string>;
  /** Found bonus words of the puzzle on the board, in the order they were found. */
  found: string[];
  /** Take the bonus words of a puzzle into use. */
  load: (puzzle: BonusPuzzle, hashes: readonly string[]) => Promise<void>;
  /** Forget the bonus words, for a player who does not have them. */
  clear: () => void;
  /** Read the found words again after they have changed in storage. */
  refresh: () => Promise<void>;
  /** Whether a word is a bonus word of the puzzle on the board. */
  has: (puzzle: BonusPuzzle, wordHash: string) => boolean;
  submit: (puzzle: BonusPuzzle, word: string, wordHash: string) => BonusResult;
}

const EMPTY = { puzzle: null, hashes: new Set<string>(), found: [] };

export const isSamePuzzle = (a: BonusPuzzle | null, b: BonusPuzzle | null): boolean =>
  a !== null && b !== null && a.game === b.game && a.number === b.number;

/**
 * Bonus words of supporters. They are kept apart from the board, so they can never change its
 * score, rank, statistics or synced progress.
 */
export const useBonusWordsStore = create<BonusWordsState>()((set, get) => ({
  ...EMPTY,

  load: async (puzzle, hashes) => {
    set((s) => ({
      puzzle,
      hashes: new Set(hashes),
      found: isSamePuzzle(s.puzzle, puzzle) ? s.found : [],
    }));
    await get().refresh();
  },

  clear: () => set(EMPTY),

  refresh: async () => {
    const { puzzle, hashes } = get();
    if (puzzle === null) return;
    for (;;) {
      const stored = readFoundBonusWords(puzzle);
      const valid = await findValidWords(stored, [...hashes]);
      if (!isSamePuzzle(get().puzzle, puzzle) || get().hashes !== hashes) return;
      // Another word may have been found while these were hashed
      if (readFoundBonusWords(puzzle).join() !== stored.join()) continue;
      set({ found: stored.filter((w) => valid.has(w)) });
      return;
    }
  },

  has: (puzzle, wordHash) => isSamePuzzle(get().puzzle, puzzle) && get().hashes.has(wordHash),

  submit: (puzzle, word, wordHash) => {
    if (!get().has(puzzle, wordHash)) return 'unknown';
    const stored = readFoundBonusWords(puzzle);
    if (stored.includes(word)) {
      if (!get().found.includes(word)) void get().refresh();
      return 'repeat';
    }
    saveFoundBonusWords(puzzle, [...stored, word]);
    set((s) => ({ found: [...s.found, word] }));
    return 'found';
  },
}));

watchOtherTabs(
  () => {
    const { puzzle } = useBonusWordsStore.getState();
    return puzzle && bonusStateKey(puzzle);
  },
  () => void useBonusWordsStore.getState().refresh(),
);

// watchOtherTabs ignores event.key === null (localStorage.clear()), so handle it separately.
window.addEventListener('storage', (event) => {
  if (event.key === null && useBonusWordsStore.getState().puzzle !== null) {
    void useBonusWordsStore.getState().refresh();
  }
});
