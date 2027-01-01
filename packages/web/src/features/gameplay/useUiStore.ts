import { create } from 'zustand';
import {
  DEFAULT_ACHIEVEMENT_ANNOUNCEMENT_MS,
  DEFAULT_GAMEPLAY_ANNOUNCEMENT_MS,
  type Announcement,
  type AnnouncementInput,
} from './announcements.js';
import {
  HINT_NUDGE_DISMISSED_KEY,
  HINT_NUDGE_LAST_SHOWN_DATE_KEY,
  loadFromStorage,
  removeFromStorage,
  saveToStorage,
} from './storage.js';
import { notifyPreferenceChanged, stampPreferencesChanged } from '../theme/preference-sync.js';

/** Auto-dismiss timeout for the hint discovery nudge bubble (ms). */
export const HINT_NUDGE_AUTO_DISMISS_MS = 8000;

/**
 * What a message below the typed word tells: something went well, a pangram, a notice about a word
 * (unknown or already found), or a word that breaks the rules.
 */
export type MessageType = 'ok' | 'special' | 'notice' | 'error';

export type HintTabType = 'matrix' | 'hints';

/** Celebration overlay type. */
export type CelebrationType = 'allistyttava' | 'nohint-allistyttava' | 'taysikenno' | null;

export interface UiState {
  message: string;
  messageType: MessageType;
  secondaryMessage: string;
  secondaryType: MessageType;
  activeAnnouncement: Announcement | null;
  announcementQueue: Announcement[];
  celebration: CelebrationType;
  wordShake: boolean;
  wordRejected: boolean;
  /** An already found word that was submitted again. Highlighted as long as its message shows. */
  lastResubmittedWord: string | null;
  shareCopied: boolean;
  pressedHexIndex: number | null;
  showRanks: boolean;
  showRules: boolean;
  /** Whether the rules for the first visit are on screen. */
  showWelcome: boolean;
  /** Whether the player opened them from the full rules, so that they do not start a game. */
  welcomeFromRules: boolean;
  showAllFoundWords: boolean;
  /** Whether supporters' extra words are shown inline in FoundWords. */
  showExtraWords: boolean;
  showArchive: boolean;
  showStats: boolean;
  showSettings: boolean;
  showVersionHistory: boolean;
  showSupporter: boolean;
  showSupport: boolean;
  supporterReturnTo: 'settings' | null;
  supportReturnTo: 'settings' | 'supporter' | null;
  syncReturnTo: 'settings' | 'supporter' | 'support' | null;
  showAuth: boolean;
  viewingPuzzleDate: string | null;
  pangramRipple: boolean;
  shuffleCount: number;
  /** Persisted player preference: collapse the hint deck to a single row. */
  hintsHidden: boolean;
  /** The open tab of the hint deck. */
  hintTab: HintTabType;
  consecutiveFailedGuesses: number;
  hintNudgeDismissed: boolean;
  hintNudgeLastShownDate: string | null;
  hintNudgeVisible: boolean;
  /** Whether the tip about Pikakenno is on screen. */
  quickTipVisible: boolean;

  setHintsHidden: (hidden: boolean) => void;
  recordFailedGuess: () => number;
  canShowHintNudge: (todayHelsinki: string) => boolean;
  showHintNudge: (options?: { recordDate?: string }) => void;
  dismissHintNudge: () => void;
  dismissHintNudgeForever: () => void;
  setHintNudgeDismissedLocal: (dismissed: boolean) => void;
  clearHintNudgePersistenceLocal: () => void;
  resetGuessNudge: () => void;
  showToast: (
    msg: string,
    type?: MessageType,
    duration?: number,
    secondaryMessage?: string,
    secondaryType?: MessageType,
    onExpire?: () => void,
  ) => void;
  enqueueAnnouncement: (announcement: AnnouncementInput) => void;
  dismissAnnouncement: () => void;
  triggerWordShake: (resubmittedWord?: string | null) => void;
  triggerPangramRipple: () => void;
  triggerShuffleSpin: () => void;
  clearWordRejection: () => void;
  setCelebration: (celebration: CelebrationType) => void;
  setShareCopied: (copied: boolean) => void;
  setPressedHexIndex: (index: number | null) => void;
  setShowRanks: (show: boolean) => void;
  setShowRules: (show: boolean) => void;
  setShowAllFoundWords: (show: boolean) => void;
  setShowExtraWords: (show: boolean) => void;
  setShowArchive: (show: boolean) => void;
  setShowStats: (show: boolean) => void;
  setShowSettings: (show: boolean) => void;
  setShowVersionHistory: (show: boolean) => void;
  setShowSupporter: (show: boolean) => void;
  setShowSupport: (show: boolean) => void;
  openSupporter: (returnTo?: 'settings' | null) => void;
  openSupport: (returnTo?: 'settings' | 'supporter' | null) => void;
  openSync: (returnTo?: 'settings' | 'supporter' | 'support' | null) => void;
  setShowAuth: (show: boolean) => void;
  setViewingPuzzleDate: (date: string | null) => void;
  resetUi: () => void;
}

let announcementCounter = 0;
let announcementTimer: ReturnType<typeof setTimeout> | null = null;
let hintNudgeTimer: ReturnType<typeof setTimeout> | null = null;
let messageTimer: ReturnType<typeof setTimeout> | null = null;
let shakeTimer: ReturnType<typeof setTimeout> | null = null;
let rippleTimer: ReturnType<typeof setTimeout> | null = null;
let shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

function clearAnnouncementTimer(): void {
  if (announcementTimer !== null) {
    clearTimeout(announcementTimer);
    announcementTimer = null;
  }
}

function clearHintNudgeTimer(): void {
  if (hintNudgeTimer !== null) {
    clearTimeout(hintNudgeTimer);
    hintNudgeTimer = null;
  }
}

function readStoredHintNudgeDismissed(): boolean {
  return loadFromStorage<boolean>(HINT_NUDGE_DISMISSED_KEY) === true;
}

function readStoredHintNudgeLastShownDate(): string | null {
  const stored = loadFromStorage<string>(HINT_NUDGE_LAST_SHOWN_DATE_KEY);
  return typeof stored === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(stored) ? stored : null;
}

function getAnnouncementDuration(item: Announcement): number {
  return item.kind === 'achievement'
    ? DEFAULT_ACHIEVEMENT_ANNOUNCEMENT_MS
    : DEFAULT_GAMEPLAY_ANNOUNCEMENT_MS;
}

/** A function so that a reset reads the stored nudge values again. */
function initialUiState() {
  return {
    message: '',
    messageType: 'ok',
    secondaryMessage: '',
    secondaryType: 'ok',
    activeAnnouncement: null,
    announcementQueue: [],
    celebration: null,
    wordShake: false,
    wordRejected: false,
    lastResubmittedWord: null,
    shareCopied: false,
    pressedHexIndex: null,
    showRanks: false,
    showRules: false,
    showWelcome: false,
    welcomeFromRules: false,
    showAllFoundWords: false,
    showExtraWords: true,
    showArchive: false,
    showStats: false,
    showSettings: false,
    showVersionHistory: false,
    showSupporter: false,
    showSupport: false,
    supporterReturnTo: null,
    supportReturnTo: null,
    syncReturnTo: null,
    showAuth: false,
    viewingPuzzleDate: null,
    pangramRipple: false,
    shuffleCount: 0,
    hintsHidden: true,
    hintTab: 'matrix',
    consecutiveFailedGuesses: 0,
    hintNudgeDismissed: readStoredHintNudgeDismissed(),
    hintNudgeLastShownDate: readStoredHintNudgeLastShownDate(),
    hintNudgeVisible: false,
    quickTipVisible: false,
  } satisfies Partial<UiState>;
}

export const useUiStore = create<UiState>()((set, get) => ({
  ...initialUiState(),

  setHintsHidden: (hintsHidden) => {
    if (!hintsHidden) {
      clearHintNudgeTimer();
    }
    set({
      hintsHidden,
      ...(hintsHidden ? {} : { hintNudgeVisible: false }),
    });
  },

  recordFailedGuess: () => {
    const next = get().consecutiveFailedGuesses + 1;
    set({ consecutiveFailedGuesses: next });
    return next;
  },

  canShowHintNudge: (todayHelsinki) => {
    const state = get();
    if (state.hintNudgeDismissed || readStoredHintNudgeDismissed()) return false;
    if (
      state.hintNudgeLastShownDate === todayHelsinki ||
      readStoredHintNudgeLastShownDate() === todayHelsinki
    ) {
      return false;
    }
    return true;
  },

  showHintNudge: (options) => {
    clearHintNudgeTimer();
    const recordDate = options?.recordDate;
    if (recordDate) {
      saveToStorage(HINT_NUDGE_LAST_SHOWN_DATE_KEY, recordDate);
      set({ hintNudgeVisible: true, hintNudgeLastShownDate: recordDate });
    } else {
      set({ hintNudgeVisible: true });
    }
    hintNudgeTimer = setTimeout(() => {
      hintNudgeTimer = null;
      set({ hintNudgeVisible: false });
    }, HINT_NUDGE_AUTO_DISMISS_MS);
  },

  dismissHintNudge: () => {
    clearHintNudgeTimer();
    set({ hintNudgeVisible: false });
  },

  dismissHintNudgeForever: () => {
    clearHintNudgeTimer();
    saveToStorage(HINT_NUDGE_DISMISSED_KEY, true);
    stampPreferencesChanged();
    set({ hintNudgeDismissed: true, hintNudgeVisible: false });
    notifyPreferenceChanged();
  },

  setHintNudgeDismissedLocal: (dismissed) => {
    if (dismissed) {
      saveToStorage(HINT_NUDGE_DISMISSED_KEY, true);
    } else {
      removeFromStorage(HINT_NUDGE_DISMISSED_KEY);
    }
    if (dismissed) {
      clearHintNudgeTimer();
    }
    set((state) => ({
      hintNudgeDismissed: dismissed,
      hintNudgeVisible: dismissed ? false : state.hintNudgeVisible,
    }));
  },

  clearHintNudgePersistenceLocal: () => {
    clearHintNudgeTimer();
    removeFromStorage(HINT_NUDGE_DISMISSED_KEY);
    removeFromStorage(HINT_NUDGE_LAST_SHOWN_DATE_KEY);
    set({
      hintNudgeDismissed: false,
      hintNudgeLastShownDate: null,
      hintNudgeVisible: false,
    });
  },

  resetGuessNudge: () => {
    clearHintNudgeTimer();
    set({ consecutiveFailedGuesses: 0, hintNudgeVisible: false });
  },

  showToast: (
    msg,
    type = 'ok',
    duration = 2000,
    secondaryMessage = '',
    secondaryType = 'ok',
    onExpire,
  ) => {
    if (messageTimer !== null) clearTimeout(messageTimer);
    set({
      message: msg,
      messageType: type,
      secondaryMessage,
      secondaryType,
      lastResubmittedWord: null,
    });
    messageTimer = setTimeout(() => {
      set({
        message: '',
        messageType: 'ok',
        secondaryMessage: '',
        secondaryType: 'ok',
        lastResubmittedWord: null,
      });
      messageTimer = null;
      onExpire?.();
    }, duration);
  },

  enqueueAnnouncement: (input) => {
    const item: Announcement = {
      ...input,
      id: `ann-${++announcementCounter}`,
    };
    if (get().activeAnnouncement === null) {
      clearAnnouncementTimer();
      set({ activeAnnouncement: item });
      announcementTimer = setTimeout(() => {
        get().dismissAnnouncement();
      }, getAnnouncementDuration(item));
    } else {
      set((state) => ({
        announcementQueue: [...state.announcementQueue, item],
      }));
    }
  },

  dismissAnnouncement: () => {
    clearAnnouncementTimer();
    const queue = get().announcementQueue;
    if (queue.length === 0) {
      set({ activeAnnouncement: null });
      return;
    }
    const [next, ...rest] = queue;
    set({
      activeAnnouncement: next ?? null,
      announcementQueue: rest,
    });
    if (next) {
      announcementTimer = setTimeout(() => {
        get().dismissAnnouncement();
      }, getAnnouncementDuration(next));
    }
  },

  triggerWordShake: (resubmittedWord = null) => {
    if (shakeTimer !== null) clearTimeout(shakeTimer);
    set({
      wordRejected: true,
      wordShake: true,
      lastResubmittedWord: resubmittedWord,
    });
    shakeTimer = setTimeout(() => {
      set({ wordShake: false });
      shakeTimer = null;
    }, 400);
  },

  triggerPangramRipple: () => {
    if (rippleTimer !== null) clearTimeout(rippleTimer);
    set({ pangramRipple: true });
    rippleTimer = setTimeout(() => {
      set({ pangramRipple: false });
      rippleTimer = null;
    }, 600);
  },

  triggerShuffleSpin: () => set((s) => ({ shuffleCount: s.shuffleCount + 1 })),

  clearWordRejection: () => {
    set({ wordRejected: false, wordShake: false });
  },

  setCelebration: (celebration) => set({ celebration }),
  setShareCopied: (shareCopied) => {
    if (shareCopiedTimer !== null) {
      clearTimeout(shareCopiedTimer);
      shareCopiedTimer = null;
    }
    set({ shareCopied });
    if (shareCopied) {
      shareCopiedTimer = setTimeout(() => {
        set({ shareCopied: false });
        shareCopiedTimer = null;
      }, 2000);
    }
  },
  setPressedHexIndex: (pressedHexIndex) => set({ pressedHexIndex }),
  setShowRanks: (showRanks) => set({ showRanks }),
  setShowRules: (showRules) => set({ showRules }),
  setShowAllFoundWords: (showAllFoundWords) => set({ showAllFoundWords }),
  setShowExtraWords: (showExtraWords) => set({ showExtraWords }),
  setShowArchive: (showArchive) => set({ showArchive }),
  setShowStats: (showStats) => set({ showStats }),
  setShowSettings: (showSettings) => set({ showSettings }),
  setShowVersionHistory: (showVersionHistory) => set({ showVersionHistory }),
  setShowSupporter: (showSupporter) =>
    set(showSupporter ? { showSupporter } : { showSupporter, supporterReturnTo: null }),
  setShowSupport: (showSupport) =>
    set(showSupport ? { showSupport } : { showSupport, supportReturnTo: null }),
  openSupporter: (returnTo = null) =>
    set({
      showSupporter: true,
      supporterReturnTo: returnTo,
      supportReturnTo: null,
      syncReturnTo: null,
    }),
  openSupport: (returnTo = null) =>
    set((state) => ({
      showSupport: true,
      supportReturnTo: returnTo,
      ...(returnTo === 'supporter'
        ? { showSupporter: false, supporterReturnTo: state.supporterReturnTo }
        : { supporterReturnTo: null, syncReturnTo: null }),
    })),
  openSync: (returnTo = null) =>
    set((state) => ({
      showAuth: true,
      syncReturnTo: returnTo,
      ...(returnTo === 'supporter'
        ? {
            showSupporter: false,
            supporterReturnTo: state.supporterReturnTo,
            supportReturnTo: null,
          }
        : returnTo === 'support'
          ? {
              showSupport: false,
              supporterReturnTo: state.supporterReturnTo,
              supportReturnTo: state.supportReturnTo,
            }
          : { supporterReturnTo: null, supportReturnTo: null }),
    })),
  setShowAuth: (showAuth) => set(showAuth ? { showAuth } : { showAuth, syncReturnTo: null }),
  setViewingPuzzleDate: (viewingPuzzleDate) => set({ viewingPuzzleDate }),

  resetUi: () => {
    clearAnnouncementTimer();
    clearHintNudgeTimer();
    if (messageTimer !== null) {
      clearTimeout(messageTimer);
      messageTimer = null;
    }
    if (shakeTimer !== null) {
      clearTimeout(shakeTimer);
      shakeTimer = null;
    }
    if (rippleTimer !== null) {
      clearTimeout(rippleTimer);
      rippleTimer = null;
    }
    if (shareCopiedTimer !== null) {
      clearTimeout(shareCopiedTimer);
      shareCopiedTimer = null;
    }
    set(initialUiState());
  },
}));
