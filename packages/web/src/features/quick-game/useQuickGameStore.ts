import { create } from 'zustand';
import {
  isPangram,
  MIN_WORD_LENGTH,
  normalizeWord,
  QUICK_GAME_START_MS,
  quickGameExtraMs,
  scoreWord,
  type QuickGame,
} from '@sanakenno/shared';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { fisherYatesShuffle } from '../gameplay/useGameStore.js';
import { useUiStore } from '../gameplay/useUiStore.js';

const BEST_SCORE_KEY = 'sanakenno_quick_best';
const MAX_TYPED_LETTERS = 30;

export interface QuickGameState {
  phase: 'start' | 'playing' | 'over';
  game: QuickGame | null;
  outerLetters: string[];
  typed: string;
  /** Found words, the latest first. */
  found: string[];
  score: number;
  /** All the time of this game: the first minute and what the found words have added. */
  totalMs: number;
  best: number;
  isRecord: boolean;
  start: (game: QuickGame) => void;
  finish: () => void;
  /** Back to the start view, with the best score that is stored now. */
  reset: () => void;
  addLetter: (letter: string) => void;
  deleteLetter: () => void;
  clearWord: () => void;
  shuffle: () => void;
  submit: () => void;
}

const readBest = () => Number(loadFromStorage<number>(BEST_SCORE_KEY)) || 0;

const freshGame = () => ({
  typed: '',
  found: [],
  score: 0,
  totalMs: QUICK_GAME_START_MS,
  isRecord: false,
});

/** Pikakenno has a state of its own, so it never touches the board or the statistics. */
export const useQuickGameStore = create<QuickGameState>()((set, get) => {
  const reject = (msg: string, type: 'error' | 'notice') => {
    const ui = useUiStore.getState();
    ui.showToast(msg, type, 1500, '', 'ok', () => {
      if (!useUiStore.getState().wordRejected) return;
      useUiStore.getState().clearWordRejection();
      set({ typed: '' });
    });
    ui.triggerWordShake();
  };
  /** The next key after a rejected word starts a new one. Returns whether that happened. */
  const dropRejected = () => {
    const ui = useUiStore.getState();
    if (!ui.wordRejected) return false;
    ui.clearWordRejection();
    set({ typed: '' });
    return true;
  };
  /** The board goes away without the release of a key that is held down. */
  const leaveBoard = () => {
    dropRejected();
    useUiStore.getState().setPressedHexIndex(null);
  };

  return {
    phase: 'start',
    game: null,
    outerLetters: [],
    best: readBest(),
    ...freshGame(),

    start: (game) => {
      dropRejected();
      set({
        ...freshGame(),
        phase: 'playing',
        game,
        outerLetters: fisherYatesShuffle(game.letters.filter((l) => l !== game.center)),
        best: readBest(),
      });
    },

    finish: () => {
      const { phase, score } = get();
      if (phase !== 'playing') return;
      const best = readBest();
      const isRecord = score > best;
      if (isRecord) saveToStorage(BEST_SCORE_KEY, score);
      leaveBoard();
      set({ phase: 'over', typed: '', best: Math.max(best, score), isRecord });
    },

    reset: () => {
      leaveBoard();
      set({ ...freshGame(), phase: 'start', game: null, best: readBest() });
    },

    addLetter: (letter) => {
      dropRejected();
      set((s) => (s.typed.length >= MAX_TYPED_LETTERS ? s : { typed: s.typed + letter }));
    },

    deleteLetter: () => {
      if (!dropRejected()) set((s) => ({ typed: s.typed.slice(0, -1) }));
    },

    clearWord: () => {
      dropRejected();
      set({ typed: '' });
    },

    shuffle: () => {
      useUiStore.getState().triggerShuffleSpin();
      set((s) => ({ outerLetters: fisherYatesShuffle(s.outerLetters) }));
    },

    submit: () => {
      const { phase, game, typed, found, score, totalMs } = get();
      if (phase !== 'playing' || !game || typed === '') return;
      const word = normalizeWord(typed);
      if (word.length < MIN_WORD_LENGTH) return reject('Liian lyhyt!', 'error');
      if (!word.includes(game.center)) {
        return reject(`Kirjain '${game.center.toUpperCase()}' puuttuu!`, 'error');
      }
      if ([...word].some((letter) => !game.letters.includes(letter))) {
        return reject('Käytä vain annettuja kirjaimia!', 'error');
      }
      if (found.includes(word)) return reject('Löysit jo tämän!', 'notice');
      if (!game.words.includes(word)) return reject('Ei sanakirjassa', 'notice');

      const extraMs = quickGameExtraMs(word, game.letters);
      const points = scoreWord(word, game.letters);
      const pangram = isPangram(word, game.letters);
      const ui = useUiStore.getState();
      ui.clearWordRejection();
      ui.showToast(
        `+${points}`,
        'ok',
        1500,
        `${pangram ? 'Pangrammi! ' : ''}+${extraMs / 1000} s`,
        pangram ? 'special' : 'ok',
      );
      if (pangram) ui.triggerPangramRipple();
      set({
        typed: '',
        found: [word, ...found],
        score: score + points,
        totalMs: totalMs + extraMs,
      });
      if (found.length + 1 === game.words.length) get().finish();
    },
  };
});
