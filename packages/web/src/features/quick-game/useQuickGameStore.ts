import { create } from 'zustand';
import {
  buildQuickShareText,
  computeQuickStats,
  evaluateQuickAchievements,
  getHelsinkiDateString,
  isPangram,
  MIN_WORD_LENGTH,
  newlyReachedTiers,
  normalizeWord,
  QUICK_GAME_START_MS,
  quickGameExtraMs,
  quickGameTotalMs,
  recalcScore,
  scoreWord,
  type DailyQuickGame,
  type QuickDay,
} from '@sanakenno/shared';
import { handleBonusWordFound, showBonusWordPoints } from '../bonus-words/bonus-effects.js';
import { isSamePuzzle, useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
import { achievementUnlocked } from '../gameplay/announcements.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { hashWord } from '../gameplay/hash.js';
import { watchOtherTabs } from '../gameplay/other-tabs.js';
import { shareText } from '../gameplay/storage.js';
import { fisherYatesShuffle } from '../gameplay/useGameStore.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { onLeavingPage, queueQuickDay } from './quick-day-sync.js';
import { quickDayKey, readAllQuickDays, readQuickDay, saveQuickDay } from './quick-storage.js';

const MAX_TYPED_LETTERS = 30;
/** A longer pause between two ticks means that the device slept, so it is not play time. */
const MAX_TICK_MS = 2_000;

export interface QuickGameState {
  phase: 'start' | 'playing' | 'over';
  game: DailyQuickGame | null;
  /** The first try of the day, or null before it has begun. */
  day: QuickDay | null;
  /** Whether the game on screen is played again for fun, which is never saved. */
  isReplay: boolean;
  /** Whether the game on screen ended here, so that its result stays when the day changes. */
  justFinished: boolean;
  outerLetters: string[];
  typed: string;
  lastSubmitted: string | null;
  /** Found words in the order they were found. */
  found: string[];
  /** Extra words of a replay, which are never saved. The first try has its own in the bonus store. */
  replayExtraWords: string[];
  score: number;
  elapsedMs: number;
  /** Whole seconds left, updated once a second. */
  remainingSeconds: number;
  /** Put a day on screen, as its first try was left. */
  load: (game: DailyQuickGame) => void;
  /** Start or continue the first try, or play a finished day again. */
  start: () => void;
  /** Add time played. */
  tick: (ms: number) => void;
  /** Save the try when the clock stops for a while. */
  pause: () => void;
  finish: () => void;
  reset: () => void;
  addLetter: (letter: string) => void;
  deleteLetter: () => void;
  clearWord: () => void;
  recallWord: () => void;
  shuffle: () => void;
  submit: () => void;
  /** Share the first try, whatever is on screen. */
  share: () => Promise<void>;
}

const secondsLeft = (found: string[], letters: string[], elapsedMs: number) =>
  Math.ceil(Math.max(0, quickGameTotalMs(found, letters) - elapsedMs) / 1000);

const EMPTY_TRY = {
  typed: '',
  lastSubmitted: null,
  found: [] as string[],
  replayExtraWords: [] as string[],
  score: 0,
  elapsedMs: 0,
  remainingSeconds: QUICK_GAME_START_MS / 1000,
};

/** A stored try for the screen, with only the words that the game has. */
function tryFromDay(game: DailyQuickGame, day: QuickDay | null) {
  const found = day ? [...new Set(day.found)].filter((word) => game.words.includes(word)) : [];
  const elapsedMs = day?.elapsed_ms ?? 0;
  return {
    ...EMPTY_TRY,
    day,
    found,
    score: recalcScore(found, game.letters),
    elapsedMs,
    remainingSeconds: secondsLeft(found, game.letters, elapsedMs),
  };
}

const readAchievements = () => evaluateQuickAchievements(computeQuickStats(readAllQuickDays()));

/** The clear marker when the try on screen was read. Another value means that it was deleted. */
let marker: string | null = null;

export const useQuickGameStore = create<QuickGameState>()((set, get) => {
  const reject = (msg: string, type: 'error' | 'notice', refound: string | null = null) => {
    const ui = useUiStore.getState();
    ui.showToast(msg, type, 1500, '', 'ok', () => {
      if (!useUiStore.getState().wordRejected) return;
      useUiStore.getState().clearWordRejection();
      set({ typed: '' });
    });
    ui.triggerWordShake(refound);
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
  /** A word that the game does not have may still be an extra word of a supporter. */
  const submitUnknown = async (word: string) => {
    const { game, typed, isReplay } = get();
    const bonus = useBonusWordsStore.getState();
    const puzzle = game && { game: 'pikakenno' as const, number: game.number };
    if (!game || !isSamePuzzle(bonus.puzzle, puzzle)) return reject('Ei sanakirjassa', 'notice');

    const wordHash = await hashWord(word);
    const now = get();
    if (now.phase !== 'playing' || now.game !== game || now.isReplay !== isReplay) return;
    let result = bonus.has(puzzle!, wordHash) ? 'found' : 'unknown';
    if (!isReplay) result = bonus.submit(puzzle!, word, wordHash);
    else if (now.replayExtraWords.includes(word)) result = 'repeat';

    if (result === 'found') {
      if (isReplay) {
        set({ replayExtraWords: [...now.replayExtraWords, word] });
        showBonusWordPoints(word, game.letters);
      } else {
        handleBonusWordFound(puzzle!, word, game.letters);
      }
      set({ typed: '' });
      return;
    }
    // A double Enter submits the same word twice, and the first one has emptied the field
    if (now.typed !== typed) return;
    if (result === 'repeat') reject('Löysit jo tämän!', 'notice');
    else reject('Ei sanakirjassa', 'notice');
  };
  const readTry = (game: DailyQuickGame) => tryFromDay(game, readQuickDay(game.date));
  /** Save the first try as it is now, and `send` it to the player's other devices too. */
  const save = (send = true, finishedAt: number | null = null) => {
    const { game, day, isReplay, found, score, elapsedMs } = get();
    if (!game || !day || isReplay || readClearMarker() !== marker) return;
    const stored = readQuickDay(game.date);
    // Another tab has played further, so the try goes on from there, even if it ended here
    if (stored && stored.finished_at === null && stored.elapsed_ms > Math.round(elapsedMs)) {
      set({ ...readTry(game), phase: 'playing', justFinished: false });
      return;
    }
    const saved = saveQuickDay({
      ...day,
      found,
      score,
      elapsed_ms: Math.round(elapsedMs),
      finished_at: finishedAt,
    });
    set({ day: saved });
    if (send) queueQuickDay(game.date);
    // Another tab has already finished the first try of this day
    if (saved.finished_at !== null && saved.finished_at !== finishedAt) {
      leaveBoard();
      set({ ...readTry(game), phase: 'over' });
    }
  };

  return {
    phase: 'start',
    game: null,
    day: null,
    isReplay: false,
    justFinished: false,
    outerLetters: [],
    ...EMPTY_TRY,

    load: (game) => {
      leaveBoard();
      marker = readClearMarker();
      const loaded = readTry(game);
      set({
        ...loaded,
        game,
        phase: loaded.day?.finished_at != null ? 'over' : 'start',
        isReplay: false,
        justFinished: false,
        outerLetters: fisherYatesShuffle(game.letters.filter((l) => l !== game.center)),
      });
    },

    start: () => {
      const { game } = get();
      if (!game) return;
      leaveBoard();
      marker = readClearMarker();
      const stored = readTry(game);
      const isReplay = stored.day?.finished_at != null;
      if (isReplay) {
        set({ ...EMPTY_TRY, day: stored.day, isReplay, justFinished: false, phase: 'playing' });
        return;
      }
      const day = stored.day ?? {
        date: game.date,
        number: game.number,
        found: [],
        score: 0,
        max_score: game.max_score,
        word_count: game.words.length,
        elapsed_ms: 0,
        played_on: getHelsinkiDateString(),
        finished_at: null,
      };
      set({ ...stored, day, isReplay, justFinished: false, phase: 'playing' });
      save();
    },

    tick: (ms) => {
      const { phase, game, found, elapsedMs, remainingSeconds } = get();
      if (phase !== 'playing' || !game) return;
      const total = quickGameTotalMs(found, game.letters);
      const elapsed = Math.min(total, elapsedMs + Math.min(MAX_TICK_MS, Math.max(0, ms)));
      const seconds = secondsLeft(found, game.letters, elapsed);
      set({ elapsedMs: elapsed });
      if (elapsed >= total) get().finish();
      else if (seconds !== remainingSeconds) {
        set({ remainingSeconds: seconds });
        save(false);
      }
    },

    pause: () => {
      if (get().phase === 'playing') save();
    },

    finish: () => {
      const { phase, game, found, elapsedMs } = get();
      if (phase !== 'playing' || !game) return;
      leaveBoard();
      set({
        phase: 'over',
        justFinished: true,
        typed: '',
        remainingSeconds: secondsLeft(found, game.letters, elapsedMs),
      });
      const before = readAchievements();
      save(true, Date.now());
      for (const reached of newlyReachedTiers(before, readAchievements())) {
        useUiStore
          .getState()
          .enqueueAnnouncement(achievementUnlocked(reached, reached.currentTier));
      }
    },

    reset: () => {
      if (get().phase === 'playing') save();
      leaveBoard();
      set({
        ...EMPTY_TRY,
        phase: 'start',
        game: null,
        day: null,
        isReplay: false,
        justFinished: false,
      });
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

    recallWord: () => {
      dropRejected();
      set((s) => (s.lastSubmitted === null ? s : { typed: s.lastSubmitted }));
    },

    shuffle: () => {
      useUiStore.getState().triggerShuffleSpin();
      set((s) => ({ outerLetters: fisherYatesShuffle(s.outerLetters) }));
    },

    submit: () => {
      const { phase, game, typed, found, score, elapsedMs } = get();
      if (phase !== 'playing' || !game || typed === '') return;
      set({ lastSubmitted: typed });
      const word = normalizeWord(typed);
      if (word.length < MIN_WORD_LENGTH) return reject('Liian lyhyt!', 'error');
      if (!word.includes(game.center)) {
        return reject(`Kirjain '${game.center.toUpperCase()}' puuttuu!`, 'error');
      }
      if ([...word].some((letter) => !game.letters.includes(letter))) {
        return reject('Käytä vain annettuja kirjaimia!', 'error');
      }
      if (found.includes(word)) return reject('Löysit jo tämän!', 'notice', word);
      if (!game.words.includes(word)) return void submitUnknown(word);

      const points = scoreWord(word, game.letters);
      const pangram = isPangram(word, game.letters);
      const ui = useUiStore.getState();
      ui.clearWordRejection();
      ui.showToast(
        `+${points}`,
        'ok',
        1500,
        `${pangram ? 'Pangrammi! ' : ''}+${quickGameExtraMs(word, game.letters) / 1000} s`,
        pangram ? 'special' : 'ok',
      );
      if (pangram) ui.triggerPangramRipple();
      const nowFound = [...found, word];
      set({
        typed: '',
        found: nowFound,
        score: score + points,
        remainingSeconds: secondsLeft(nowFound, game.letters, elapsedMs),
      });
      if (nowFound.length === game.words.length) get().finish();
      else save();
    },

    share: async () => {
      const { day } = get();
      if (day?.finished_at == null) return;
      if ((await shareText(buildQuickShareText(day))) === 'clipboard') {
        useUiStore.getState().setShareCopied(true);
        setTimeout(() => useUiStore.getState().setShareCopied(false), 2000);
      }
    },
  };
});

onLeavingPage(() => useQuickGameStore.getState().pause());

/** Take the stored first try into use again after another tab or a sync has changed it. */
export function refreshQuickDay(): void {
  const { game, day, phase, isReplay, elapsedMs } = useQuickGameStore.getState();
  if (!game) return;
  const stored = readQuickDay(game.date);
  if (readClearMarker() === marker) {
    if (!stored || (phase === 'playing' && isReplay)) return;
    if (phase === 'playing' && stored.finished_at === null) {
      if (stored.elapsed_ms > elapsedMs) useQuickGameStore.setState(tryFromDay(game, stored));
      return;
    }
  }
  if (JSON.stringify(stored) !== JSON.stringify(day)) useQuickGameStore.getState().load(game);
}

watchOtherTabs(() => {
  const { game } = useQuickGameStore.getState();
  return game && quickDayKey(game.date);
}, refreshQuickDay);
