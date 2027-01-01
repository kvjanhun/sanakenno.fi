import { create } from 'zustand';
import {
  buildQuickShareText,
  computeQuickStats,
  countQuickPangrams,
  evaluateQuickAchievements,
  getHelsinkiDateString,
  isPangram,
  isSameQuickDay,
  mergeQuickDays,
  MIN_WORD_LENGTH,
  newlyReachedTiers,
  normalizeWord,
  QUICK_GAME_MAX_TRIES,
  QUICK_GAME_START_MS,
  quickGameExtraMs,
  quickGameTotalMs,
  recalcScore,
  scoreWord,
  type DailyQuickGame,
  type QuickDay,
} from '@sanakenno/shared';
import { handleBonusWordFound, showBonusWordPoints } from '../bonus-words/bonus-effects.js';
import { recordRecentWord } from '../bonus-words/recent-order.js';
import { isSamePuzzle, useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
import { achievementUnlocked } from '../gameplay/announcements.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { hashWord } from '../gameplay/hash.js';
import { watchOtherTabs } from '../gameplay/other-tabs.js';
import { shareText } from '../gameplay/storage.js';
import { fisherYatesShuffle } from '../gameplay/useGameStore.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { onLeavingPage, queueQuickDay } from './quick-day-sync.js';
import {
  clearQuickRun,
  quickDayKey,
  readAllQuickDays,
  readQuickDay,
  readQuickRun,
  saveQuickDay,
  saveQuickRun,
  type QuickRun,
} from './quick-storage.js';

const MAX_TYPED_LETTERS = 30;
/** A longer pause between two ticks means that the device slept, so it is not play time. */
const MAX_TICK_MS = 2_000;

export interface QuickGameState {
  phase: 'start' | 'playing' | 'over';
  game: DailyQuickGame | null;
  /** The best run and the tries of the day, or null before the first try. */
  day: QuickDay | null;
  /** Whether the run on screen is for fun after the answers were revealed, and never saved. */
  isReplay: boolean;
  /** Whether a try has begun on this device and not ended. */
  isUnfinished: boolean;
  /** Whether the game on screen ended here, so that its result stays when the day changes. */
  justFinished: boolean;
  outerLetters: string[];
  typed: string;
  lastSubmitted: string | null;
  /** Found words in the order they were found. */
  found: string[];
  /** Extra words of a replay, which are never saved. Those of the day are in the bonus store. */
  replayExtraWords: string[];
  score: number;
  elapsedMs: number;
  /** Whole seconds left, updated once a second. */
  remainingSeconds: number;
  /** Put a day on screen, as it was left. */
  load: (game: DailyQuickGame) => void;
  /** Start a new try if any is left, continue an unfinished one, or play a revealed day for fun. */
  start: () => void;
  /** Add time played. */
  tick: (ms: number) => void;
  /** Save the run when the clock stops for a while. */
  pause: () => void;
  finish: () => void;
  /** End the run at the player's wish, also one that waits to be continued. */
  endEarly: () => void;
  /** Show the answers, which ends the day with its best run. */
  reveal: () => void;
  reset: () => void;
  addLetter: (letter: string) => void;
  deleteLetter: () => void;
  clearWord: () => void;
  recallWord: () => void;
  shuffle: () => void;
  submit: () => void;
  /** Share the best run and the tries, whatever is on screen. */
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

/** The id of the try on screen, or null when the browser refuses to store it. */
let runId: string | null = null;
/** Which try of the day is on screen. Another device may have begun a later one. */
let runNumber = 1;

/** A stored run for the screen, with only the words that the game has. */
function showRun(game: DailyQuickGame, run: Pick<QuickRun, 'found' | 'elapsed_ms'> | null) {
  const found = run ? [...new Set(run.found)].filter((word) => game.words.includes(word)) : [];
  const elapsedMs = run?.elapsed_ms ?? 0;
  return {
    ...EMPTY_TRY,
    found,
    score: recalcScore(found, game.letters),
    elapsedMs,
    remainingSeconds: secondsLeft(found, game.letters, elapsedMs),
  };
}

const isRevealed = (day: QuickDay | null): boolean => day !== null && day.revealed_at !== null;

/** Whether every try has begun. The last one may still be running on another device. */
export const hasNoTriesLeft = (day: QuickDay | null): boolean =>
  day !== null && day.finished_at !== null && day.tries >= QUICK_GAME_MAX_TRIES;

const readAchievements = () => evaluateQuickAchievements(computeQuickStats(readAllQuickDays()));

/** The clear marker when the day on screen was read. Another value means that it was deleted. */
let marker: string | null = null;

/** The stored day with what only this page knows, as a full storage may have refused the newest. */
function readLatestDay(date: string): QuickDay | null {
  const { game, day } = useQuickGameStore.getState();
  const stored = readQuickDay(date);
  const known = game?.date === date && readClearMarker() === marker ? day : null;
  return stored && known ? mergeQuickDays(known, stored) : (stored ?? known);
}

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
    const { game, day, typed, isReplay } = get();
    const bonus = useBonusWordsStore.getState();
    const puzzle = game && { game: 'pikakenno' as const, number: game.number };
    if (!game || !isSamePuzzle(bonus.puzzle, puzzle)) return reject('Ei sanakirjassa', 'notice');

    const wordHash = await hashWord(word);
    const now = get();
    if (now.phase !== 'playing' || now.game !== game || now.isReplay !== isReplay) return;
    if (now.day?.tries !== day?.tries) return;
    let result = bonus.has(puzzle!, wordHash) ? 'found' : 'unknown';
    if (!isReplay) result = bonus.submit(puzzle!, word, wordHash);
    else if (now.replayExtraWords.includes(word)) result = 'repeat';

    if (result === 'found') {
      if (isReplay) {
        set({ replayExtraWords: [...now.replayExtraWords, word] });
        showBonusWordPoints(word, game.letters, 'pikakenno');
      } else {
        handleBonusWordFound(puzzle!, word, game.letters);
      }
      set({ typed: '' });
      return;
    }
    // A double Enter submits the same word twice, and the first one has emptied the field
    if (now.typed !== typed) return;
    if (result === 'repeat') reject('Löysit jo tämän!', 'notice', word);
    else reject('Ei sanakirjassa', 'notice');
  };
  /** Whether the run on screen may still be saved. */
  const isSaved = () => {
    const { game, isReplay } = get();
    return game !== null && !isReplay && readClearMarker() === marker;
  };
  /**
   * Whether the try on screen is as far as its stored copy. If another tab has played it further,
   * it goes on from there, and if another tab has ended it, the day is shown as it is now.
   */
  const isUpToDate = (game: DailyQuickGame) => {
    if (runId === null) return true;
    const stored = readQuickRun(game.date);
    if (stored?.id !== runId) get().load(game);
    else if (stored.elapsed_ms > Math.round(get().elapsedMs)) set(showRun(game, stored));
    else return true;
    return false;
  };
  const saveRun = () => {
    const { game, phase } = get();
    if (!game || phase !== 'playing' || !isSaved() || !isUpToDate(game)) return;
    const { found, elapsedMs } = get();
    if (runId === null) return;
    saveQuickRun(game.date, {
      id: runId,
      number: runNumber,
      found,
      elapsed_ms: Math.round(elapsedMs),
    });
  };
  /** Save the day, send it to the player's other devices and announce new achievements. */
  const saveDay = (day: QuickDay) => {
    const before = readAchievements();
    // The day on screen counts even when the browser refuses to store it
    const known = get().day;
    const saved = saveQuickDay(known ? mergeQuickDays(known, day) : day);
    set({ day: saved });
    queueQuickDay(day.date);
    for (const reached of newlyReachedTiers(before, readAchievements())) {
      useUiStore.getState().enqueueAnnouncement(achievementUnlocked(reached, reached.currentTier));
    }
    return saved;
  };

  return {
    phase: 'start',
    game: null,
    day: null,
    isReplay: false,
    isUnfinished: false,
    justFinished: false,
    outerLetters: [],
    ...EMPTY_TRY,

    load: (game) => {
      leaveBoard();
      const day = readLatestDay(game.date);
      marker = readClearMarker();
      const run = isRevealed(day) ? null : readQuickRun(game.date);
      const hasResult = run === null && day !== null && day.finished_at !== null;
      set({
        ...showRun(game, run ?? (hasResult ? day : null)),
        game,
        day,
        phase: hasResult ? 'over' : 'start',
        isReplay: false,
        isUnfinished: run !== null,
        justFinished: false,
        outerLetters: fisherYatesShuffle(game.letters.filter((l) => l !== game.center)),
      });
    },

    start: () => {
      const { game } = get();
      if (!game) return;
      leaveBoard();
      const day = readLatestDay(game.date);
      marker = readClearMarker();
      const isReplay = isRevealed(day);
      const run = isReplay ? null : readQuickRun(game.date);
      if (!isReplay && !run && hasNoTriesLeft(day)) return get().load(game);
      set({
        ...showRun(game, run),
        day,
        isReplay,
        isUnfinished: false,
        justFinished: false,
        phase: 'playing',
      });
      if (isReplay) return;
      runId = run?.id ?? null;
      const tries = run ? (day?.tries ?? 1) : Math.min(QUICK_GAME_MAX_TRIES, (day?.tries ?? 0) + 1);
      runNumber = run?.number ?? tries;
      if (run) return;
      const id = `${Date.now()}-${Math.random()}`;
      saveQuickRun(game.date, { id, number: tries, found: [], elapsed_ms: 0 });
      if (readQuickRun(game.date)?.id === id) runId = id;
      saveDay({
        ...(day ?? {
          date: game.date,
          number: game.number,
          found: [],
          score: 0,
          max_score: game.max_score,
          word_count: game.words.length,
          elapsed_ms: 0,
          played_on: getHelsinkiDateString(),
          finished_at: null,
          revealed_at: null,
          most_words: 0,
          most_pangrams: 0,
          longest_ms: 0,
        }),
        tries,
      });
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
        saveRun();
      }
    },

    pause: saveRun,

    endEarly: () => {
      const { phase, game } = get();
      if (phase === 'start' && game) {
        // Another tab may have ended it or revealed the answers, and then there is nothing to end
        const isOver = isRevealed(readLatestDay(game.date)) || !readQuickRun(game.date);
        if (isOver) return get().load(game);
        get().start();
      }
      get().finish();
    },

    finish: () => {
      const { phase, game, day, found, score, elapsedMs } = get();
      if (phase !== 'playing' || !game) return;
      const saves = isSaved();
      const stored = readQuickDay(game.date);
      const isLate = saves && isRevealed(stored);
      if (saves && !isLate && !isUpToDate(game)) return;
      leaveBoard();
      set({
        phase: 'over',
        justFinished: true,
        typed: '',
        remainingSeconds: secondsLeft(found, game.letters, elapsedMs),
      });
      if (!saves || !day) return;
      clearQuickRun(game.date);
      if (isLate) {
        set({ day: stored, isReplay: true });
        return;
      }
      const now = Date.now();
      saveDay({
        ...day,
        found,
        score,
        elapsed_ms: Math.round(elapsedMs),
        finished_at: now,
        // Nothing is left to find, or no tries to find it with
        revealed_at:
          found.length === game.words.length || runNumber >= QUICK_GAME_MAX_TRIES ? now : null,
        most_words: found.length,
        most_pangrams: countQuickPangrams(found),
        longest_ms: Math.round(elapsedMs),
      });
    },

    reveal: () => {
      const { phase, game, day } = get();
      if (phase !== 'over' || !game || day?.finished_at == null || !isSaved()) return;
      clearQuickRun(game.date);
      const saved = saveDay({ ...day, revealed_at: Date.now() });
      set(showRun(game, saved));
    },

    reset: () => {
      saveRun();
      leaveBoard();
      set({
        ...EMPTY_TRY,
        phase: 'start',
        game: null,
        day: null,
        isReplay: false,
        isUnfinished: false,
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
      recordRecentWord(word);
      const nowFound = [...found, word];
      set({
        typed: '',
        found: nowFound,
        score: score + points,
        remainingSeconds: secondsLeft(nowFound, game.letters, elapsedMs),
      });
      if (nowFound.length === game.words.length) get().finish();
      else saveRun();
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

/** Take the stored day into use after another tab or a sync has changed it. */
export function refreshQuickDay(): void {
  const { game, day, phase, isReplay, justFinished, load, pause } = useQuickGameStore.getState();
  if (!game) return;
  const latest = readLatestDay(game.date);
  if (latest && day ? isSameQuickDay(latest, day) : latest === day) return;
  const wasDeleted = readClearMarker() !== marker;
  if (wasDeleted || (phase !== 'playing' && !justFinished)) {
    load(game);
    return;
  }
  // The run on screen stays, but one that goes on after the reveal is only for fun
  const lateRun = phase === 'playing' && !isReplay && isRevealed(latest);
  if (lateRun) clearQuickRun(game.date);
  useQuickGameStore.setState(lateRun ? { day: latest, isReplay: true } : { day: latest });
  // Another tab may have ended the same try
  pause();
}

watchOtherTabs(() => {
  const { game } = useQuickGameStore.getState();
  return game && quickDayKey(game.date);
}, refreshQuickDay);
