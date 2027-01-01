import { create } from 'zustand';
import {
  AUTH_TOKEN_STORAGE_KEY,
  type SyncProgressPayload,
  type SyncProgressResponse,
  type TransferTicketResponse,
} from '@sanakenno/shared';
import {
  fetchPlayerMe,
  fetchPlayerSync,
  postPlayerLogout,
  postPlayerTransferCreate,
  postPlayerTransferTicket,
  postPlayerTransferUse,
  postSyncPreferences,
  postSyncProgress,
} from '../../api/client.js';
import { cancelPendingBonusSync } from '../bonus-words/bonus-sync.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { getRawStorage, loadStoredToken, saveToStorage } from '../gameplay/storage.js';
import { registerPreferenceSyncCallback } from '../theme/preference-sync.js';
import {
  clearStoredAuthCredentials,
  createOrGetPlayerIdentity,
  ensureStoredPlayerKey,
  hasInFlightPlayerInit,
  hasLocalProgress,
  persistLinkedFlag,
  recoverSessionWithPlayerKey,
  rotateStoredPlayerKey,
  storeKeyFromTransfer,
  type CreatePlayerIdentityOptions,
} from './player-init.js';
import { playerErrorMessage } from './player-error-message.js';
import {
  applySyncedProgressResponse,
  LINKED_STATE_STORAGE_KEY,
  PLAYER_KEY_STORAGE_KEY,
  pullAndMergeData,
  pushLocalDataAheadOfServer,
} from './sync-reconcile.js';
import { sendQuickDay } from './sync-quick-day.js';
import {
  buildLocalPreferences,
  buildRevealedSyncPayload,
  clearAllLocalProgress,
  gatherLocalData,
} from './sync-local.js';

export interface AuthState {
  isLoggedIn: boolean;
  playerId: number | null;
  playerKey: string | null;
  isLinked: boolean;
  sessionCount: number;
  isLoading: boolean;
  error: string | null;
  syncRevision: number;

  bumpSyncRevision: () => void;
  initialize: () => Promise<void>;
  pullAndMerge: () => Promise<boolean>;
  initPlayer: (options?: CreatePlayerIdentityOptions) => Promise<void>;
  ensurePlayerInitialized: (options?: CreatePlayerIdentityOptions) => Promise<string | null>;
  refreshSessionCount: () => Promise<void>;
  revealShareOptions: () => void;
  sendTransferEmail: (email: string) => Promise<void>;
  useTransfer: (token: string) => Promise<void>;
  rotatePlayerKey: () => Promise<void>;
  logout: (options?: { clearLocalProgress?: boolean }) => Promise<void>;
  syncProgress: (payload: SyncProgressPayload) => Promise<SyncProgressResponse | undefined>;
  syncProgressDebounced: (payload: SyncProgressPayload) => void;
  syncRevealedPuzzle: (puzzleNumber: number) => Promise<void>;
  flushPendingSync: () => Promise<void>;
  requestTransferTicket: () => Promise<TransferTicketResponse>;
  syncPreferences: () => Promise<void>;
  clearError: () => void;
}

const DEBOUNCE_DELAY_MS = 1500;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const pendingSyncQueue = new Map<number, SyncProgressPayload>();
let inFlightFlush: Promise<void> | null = null;
let queueVersion = 0;
/** Clear marker the pending queue was filled under. */
let queueMarker: string | null = null;

/** Forget queued progress that has been deleted since, here or in another tab. */
function discardClearedQueue(): void {
  if (readClearMarker() !== queueMarker) pendingSyncQueue.clear();
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isLoggedIn: false,
  playerId: null,
  playerKey: null,
  isLinked: false,
  sessionCount: 1,
  isLoading: false,
  error: null,
  syncRevision: 0,

  clearError: () => set({ error: null }),
  bumpSyncRevision: () => set((s) => ({ syncRevision: s.syncRevision + 1 })),

  revealShareOptions: () => {
    saveToStorage(LINKED_STATE_STORAGE_KEY, 'true');
    set({ isLinked: true });
  },

  pullAndMerge: async () => {
    const token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return false;
    const marker = readClearMarker();
    const syncData = await fetchPlayerSync(token);
    if (!syncData || readClearMarker() !== marker) return false;

    const localBefore = gatherLocalData();
    const changed = pullAndMergeData(syncData, () => void get().syncPreferences());
    if (changed) {
      get().bumpSyncRevision();
    }
    const appliedFromPush = await pushLocalDataAheadOfServer(localBefore, syncData, {
      syncProgress: (payload) =>
        get()
          .syncProgress(payload)
          .then((response) => (readClearMarker() === marker ? response : undefined))
          .catch(() => undefined),
      syncQuickDay: (day) => sendQuickDay(token, day),
      onApplied: () => get().bumpSyncRevision(),
    });
    return changed || appliedFromPush;
  },

  initialize: async () => {
    const storedToken = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
    const storedPlayerKey = loadStoredToken(PLAYER_KEY_STORAGE_KEY);
    const storedIsLinked = getRawStorage(LINKED_STATE_STORAGE_KEY) === 'true';

    const recoverWithKey = async (): Promise<'recovered' | 'transient_error' | 'unavailable'> => {
      if (!storedPlayerKey) return 'unavailable';
      const result = await recoverSessionWithPlayerKey(storedPlayerKey, () => {
        void get().syncPreferences();
      });
      if (result.status === 'recovered') {
        set({
          isLoggedIn: true,
          playerId: result.identity.playerId,
          playerKey: result.identity.playerKey,
          sessionCount: result.identity.sessionCount,
          isLinked: result.identity.isLinked,
          isLoading: false,
        });
        if (result.changed) {
          get().bumpSyncRevision();
        }
        return 'recovered';
      }
      if (result.status === 'transient_error') {
        set({ isLoading: false });
        return 'transient_error';
      }
      return 'unavailable';
    };

    const initFromLocalProgress = async (): Promise<void> => {
      if (hasLocalProgress()) {
        await get().initPlayer();
      } else {
        set({
          isLoggedIn: false,
          playerId: null,
          playerKey: null,
          isLinked: false,
          isLoading: false,
        });
      }
    };

    if (!storedToken) {
      set({ isLoading: true, isLinked: storedIsLinked, playerKey: storedPlayerKey });
      const recovery = await recoverWithKey();
      if (recovery !== 'unavailable') return;
      if (storedPlayerKey) {
        clearStoredAuthCredentials();
      }
      await initFromLocalProgress();
      return;
    }

    set({ isLoading: true, isLinked: storedIsLinked, playerKey: storedPlayerKey });
    try {
      const me = await fetchPlayerMe(storedToken);
      if (!me) {
        const recovery = await recoverWithKey();
        if (recovery !== 'unavailable') return;
        clearStoredAuthCredentials();
        await initFromLocalProgress();
        return;
      }

      const sessionCount = me.session_count ?? 1;
      const isLinked = persistLinkedFlag(sessionCount);
      set({ isLoggedIn: true, playerId: me.player_id, sessionCount, isLinked, isLoading: false });
      const playerKey = await ensureStoredPlayerKey(storedToken);
      if (playerKey) set({ playerKey });
      await get().pullAndMerge();
    } catch {
      set({ isLoading: false });
    }
  },

  initPlayer: async (options) => {
    set({ isLoading: true, error: null });
    try {
      await createOrGetPlayerIdentity(
        (identity, changed) => {
          set({
            isLoggedIn: true,
            playerId: identity.playerId,
            playerKey: identity.playerKey,
            sessionCount: identity.sessionCount,
            isLinked: identity.isLinked,
            isLoading: false,
          });
          if (changed) {
            get().bumpSyncRevision();
          }
        },
        () => void get().syncPreferences(),
        options,
      );
      set({ isLoading: false });
    } catch (err: unknown) {
      set({ isLoading: false, error: playerErrorMessage(err, 'Alustus epäonnistui') });
    }
  },

  ensurePlayerInitialized: async (options) => {
    if (!hasInFlightPlayerInit()) {
      const existingToken = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
      if (existingToken) return existingToken;
    }
    await get().initPlayer(options);
    return loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
  },

  refreshSessionCount: async () => {
    const token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return;
    try {
      const me = await fetchPlayerMe(token);
      // Signed out or paired meanwhile: the answer belongs to the earlier session.
      if (!me || loadStoredToken(AUTH_TOKEN_STORAGE_KEY) !== token) return;
      const sessionCount = me.session_count ?? 1;
      const isLinked = persistLinkedFlag(sessionCount);
      set({ isLoggedIn: true, playerId: me.player_id, sessionCount, isLinked });
    } catch {
      // ignore network errors
    }
  },

  sendTransferEmail: async (email: string) => {
    const token = await get().ensurePlayerInitialized();
    if (!token) {
      set({ error: 'Kirjautuminen puuttuu' });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      await postPlayerTransferCreate(token, { email });
      get().revealShareOptions();
      set({ isLoading: false });
    } catch (err: unknown) {
      set({ isLoading: false, error: playerErrorMessage(err, 'Sähköpostin lähetys epäonnistui') });
    }
  },

  useTransfer: async (token: string) => {
    if (get().playerKey === token) {
      await get().refreshSessionCount();
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const currentToken = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
      const marker = readClearMarker();
      const local = gatherLocalData();
      const res = await postPlayerTransferUse({ token, ...local }, currentToken);
      if (readClearMarker() !== marker) throw new Error('Progress was deleted meanwhile');

      saveToStorage(AUTH_TOKEN_STORAGE_KEY, res.token);
      const playerKey = storeKeyFromTransfer(token, res.player_key);
      const count = res.session_count ?? 1;
      const isLinked = persistLinkedFlag(count);

      set({
        isLoggedIn: true,
        playerId: res.player_id,
        playerKey,
        sessionCount: count,
        isLinked,
        isLoading: false,
      });

      pullAndMergeData(res, () => void get().syncPreferences());
      get().bumpSyncRevision();
    } catch (err: unknown) {
      set({ isLoading: false, error: playerErrorMessage(err, 'Yhdistäminen epäonnistui') });
    }
  },

  rotatePlayerKey: async () => {
    const token = await get().ensurePlayerInitialized();
    if (!token) return;

    set({ isLoading: true, error: null });
    try {
      const playerKey = await rotateStoredPlayerKey(token);
      set({ playerKey, sessionCount: 1, isLinked: false, isLoading: false });
    } catch (err: unknown) {
      set({
        isLoading: false,
        error: playerErrorMessage(err, 'Muiden laitteiden poistaminen epäonnistui'),
      });
    }
  },

  logout: async (options?: { clearLocalProgress?: boolean }) => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    pendingSyncQueue.clear();
    cancelPendingBonusSync();
    const token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
    clearStoredAuthCredentials();

    if (options?.clearLocalProgress) {
      clearAllLocalProgress();
    }

    set({
      isLoggedIn: false,
      playerId: null,
      playerKey: null,
      sessionCount: 1,
      isLinked: false,
    });
    get().bumpSyncRevision();

    // The device is already signed out here, so a slow or lost reply must not hold the player up.
    if (token) void postPlayerLogout(token);
  },

  syncProgress: async (payload: SyncProgressPayload) => {
    const token =
      loadStoredToken(AUTH_TOKEN_STORAGE_KEY) ??
      (await get().ensurePlayerInitialized({
        pendingSlots: new Set([payload.puzzle_number]),
      }));
    if (!token) return undefined;
    return await postSyncProgress(token, payload);
  },

  syncProgressDebounced: (payload: SyncProgressPayload) => {
    discardClearedQueue();
    queueMarker = readClearMarker();
    queueVersion += 1;
    pendingSyncQueue.set(payload.puzzle_number, payload);
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void get().flushPendingSync();
    }, DEBOUNCE_DELAY_MS);
  },

  syncRevealedPuzzle: async (puzzleNumber: number) => {
    const token = await get().ensurePlayerInitialized({
      pendingSlots: new Set([puzzleNumber]),
    });
    if (!token) return;
    try {
      await get().syncProgress(buildRevealedSyncPayload(puzzleNumber));
    } catch {
      // Offline or transient failure: local revealed_<slot> will sync on next initialize pull/push
    }
  },

  flushPendingSync: async () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (inFlightFlush) {
      await inFlightFlush;
      return;
    }

    const runFlush = async () => {
      for (;;) {
        discardClearedQueue();
        if (pendingSyncQueue.size === 0) return;
        const pendingSlots = new Set(pendingSyncQueue.keys());
        const token =
          loadStoredToken(AUTH_TOKEN_STORAGE_KEY) ??
          (await get().ensurePlayerInitialized({ pendingSlots }));
        if (!token) return;

        discardClearedQueue();
        const marker = queueMarker;
        const startVersion = queueVersion;
        const entries = Array.from(pendingSyncQueue.entries());
        let hadFailure = false;
        let anyApplied = false;

        for (const [slot, payload] of entries) {
          if (readClearMarker() !== marker) break;
          try {
            const response = await postSyncProgress(token, payload);
            if (readClearMarker() !== marker) break;
            if (pendingSyncQueue.get(slot) === payload) {
              pendingSyncQueue.delete(slot);
            }
            if (response && applySyncedProgressResponse(response)) {
              anyApplied = true;
            }
          } catch {
            hadFailure = true;
          }
        }

        if (anyApplied) {
          get().bumpSyncRevision();
        }

        if (hadFailure || queueVersion === startVersion) {
          break;
        }
      }
    };

    inFlightFlush = runFlush().finally(() => {
      inFlightFlush = null;
    });
    await inFlightFlush;
  },

  requestTransferTicket: async () => {
    const token = await get().ensurePlayerInitialized();
    if (!token) throw new Error('Kirjautuminen puuttuu');
    return await postPlayerTransferTicket(token);
  },

  syncPreferences: async () => {
    const token = await get().ensurePlayerInitialized({ pushPendingPreferences: false });
    if (!token) return;
    const prefs = buildLocalPreferences();
    await postSyncPreferences(token, prefs);
  },
}));

registerPreferenceSyncCallback(() => {
  void useAuthStore.getState().syncPreferences();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    void useAuthStore.getState().flushPendingSync();
  }
});

window.addEventListener('pagehide', () => {
  void useAuthStore.getState().flushPendingSync();
});

window.addEventListener('beforeunload', () => {
  void useAuthStore.getState().flushPendingSync();
});
