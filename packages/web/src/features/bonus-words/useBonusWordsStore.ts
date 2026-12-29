import { create } from 'zustand';
import { findValidWords } from '../gameplay/hash.js';
import { BONUS_STATE_PREFIX, readFoundBonusWords, saveFoundBonusWords } from './bonus-storage.js';

export type BonusResult = 'found' | 'repeat' | 'unknown';

export interface BonusWordsState {
  slot: number | null;
  hashes: ReadonlySet<string>;
  /** Found bonus words of the puzzle on the board, in the order they were found. */
  found: string[];
  /** Take the bonus words of a puzzle into use. */
  load: (slot: number, hashes: readonly string[]) => Promise<void>;
  /** Forget the bonus words, for a player who does not have them. */
  clear: () => void;
  /** Read the found words again after they have changed in storage. */
  refresh: () => Promise<void>;
  submit: (slot: number, word: string, wordHash: string) => BonusResult;
}

const EMPTY = { slot: null, hashes: new Set<string>(), found: [] };

/**
 * Bonus words of supporters. They are kept apart from the board, so they can never change its
 * score, rank, statistics or synced progress.
 */
export const useBonusWordsStore = create<BonusWordsState>()((set, get) => ({
  ...EMPTY,

  load: async (slot, hashes) => {
    set((s) => ({ slot, hashes: new Set(hashes), found: s.slot === slot ? s.found : [] }));
    await get().refresh();
  },

  clear: () => set(EMPTY),

  refresh: async () => {
    const { slot, hashes } = get();
    if (slot === null) return;
    for (;;) {
      const stored = readFoundBonusWords(slot);
      const valid = await findValidWords(stored, [...hashes]);
      if (get().slot !== slot || get().hashes !== hashes) return;
      // Another word may have been found while these were hashed
      if (readFoundBonusWords(slot).join() !== stored.join()) continue;
      set({ found: stored.filter((w) => valid.has(w)) });
      return;
    }
  },

  submit: (slot, word, wordHash) => {
    const { slot: loadedSlot, hashes } = get();
    if (loadedSlot !== slot || !hashes.has(wordHash)) return 'unknown';
    const stored = readFoundBonusWords(slot);
    if (stored.includes(word)) return 'repeat';
    saveFoundBonusWords(slot, [...stored, word]);
    set((s) => ({ found: [...s.found, word] }));
    return 'found';
  },
}));

window.addEventListener('storage', (event) => {
  if (event.key?.startsWith(BONUS_STATE_PREFIX)) void useBonusWordsStore.getState().refresh();
});
