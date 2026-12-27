import { AUTH_TOKEN_STORAGE_KEY } from '@sanakenno/shared';
import {
  postPlayerAuthInit,
  postPlayerDeviceKey,
  postPlayerRotate,
  postPlayerTransferUse,
  postSyncPreferences,
} from '../../api/client.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { loadStoredToken, removeFromStorage, saveToStorage } from '../gameplay/storage.js';
import {
  LINKED_STATE_STORAGE_KEY,
  PLAYER_KEY_STORAGE_KEY,
  pullAndMergeData,
} from './sync-reconcile.js';
import {
  buildLocalPreferences,
  gatherLocalData,
  hasPendingLocalPreferences,
} from './sync-local.js';

export interface PlayerSessionIdentity {
  token: string;
  playerId: number;
  playerKey: string | null;
  sessionCount: number;
  isLinked: boolean;
}

export function persistLinkedFlag(sessionCount: number): boolean {
  const isLinked = sessionCount > 1;
  if (isLinked) {
    saveToStorage(LINKED_STATE_STORAGE_KEY, 'true');
  } else {
    removeFromStorage(LINKED_STATE_STORAGE_KEY);
  }
  return isLinked;
}

export function hasLocalProgress(): boolean {
  const local = gatherLocalData();
  return local.stats.records.length > 0 || local.puzzle_states.length > 0;
}

export function clearStoredAuthCredentials(): void {
  removeFromStorage(AUTH_TOKEN_STORAGE_KEY);
  removeFromStorage(PLAYER_KEY_STORAGE_KEY);
  removeFromStorage(PLAYER_KEY_CONFIRMED_STORAGE_KEY);
  removeFromStorage(LINKED_STATE_STORAGE_KEY);
}

/** Marks the stored key as one the server gave or accepted. Holds the start of that key. */
const PLAYER_KEY_CONFIRMED_STORAGE_KEY = 'sanakenno_player_key_confirmed';

function storeConfirmedPlayerKey(playerKey: string): void {
  saveToStorage(PLAYER_KEY_STORAGE_KEY, playerKey);
  saveToStorage(PLAYER_KEY_CONFIRMED_STORAGE_KEY, playerKey.slice(0, 8));
}

/**
 * Store the key that signs this device in after redeeming `token`, and return it. Redeeming a ticket
 * gives the device its own key. Redeeming a key gives none, so that key is kept and checked later.
 */
export function storeKeyFromTransfer(token: string, issuedKey?: string): string | null {
  if (issuedKey) {
    storeConfirmedPlayerKey(issuedKey);
    return issuedKey;
  }
  if (/^[0-9a-f]{64}$/i.test(token)) {
    saveToStorage(PLAYER_KEY_STORAGE_KEY, token);
    return token;
  }
  removeFromStorage(PLAYER_KEY_STORAGE_KEY);
  return null;
}

/**
 * Make sure a signed-in device holds a key that works, so it can recover after its session expires.
 * A device paired by link may hold the used ticket's ID in place of a key, so an unconfirmed key is
 * checked once. Returns the stored key, or null when none was confirmed; the next start tries again.
 */
export async function ensureStoredPlayerKey(token: string): Promise<string | null> {
  const existing = loadStoredToken(PLAYER_KEY_STORAGE_KEY);
  if (existing && loadStoredToken(PLAYER_KEY_CONFIRMED_STORAGE_KEY) === existing.slice(0, 8)) {
    return existing;
  }
  try {
    const { player_key } = await postPlayerDeviceKey(token, existing);
    // Logged out, paired or rotated meanwhile: the answer belongs to the earlier credentials.
    if (
      loadStoredToken(AUTH_TOKEN_STORAGE_KEY) !== token ||
      loadStoredToken(PLAYER_KEY_STORAGE_KEY) !== existing
    ) {
      return null;
    }
    storeConfirmedPlayerKey(player_key);
    return player_key;
  } catch {
    return null;
  }
}

/** Change the player's key on the server, which signs out every other device, and store the new one. */
export async function rotateStoredPlayerKey(token: string): Promise<string> {
  // If the answer is lost the change may still have gone through, so the next start checks the key.
  removeFromStorage(PLAYER_KEY_CONFIRMED_STORAGE_KEY);
  const { player_key } = await postPlayerRotate(token);
  if (loadStoredToken(AUTH_TOKEN_STORAGE_KEY) !== token) throw new Error('Signed out meanwhile');
  storeConfirmedPlayerKey(player_key);
  removeFromStorage(LINKED_STATE_STORAGE_KEY);
  return player_key;
}

export type PlayerKeyRecoveryResult =
  | { status: 'recovered'; identity: PlayerSessionIdentity; changed: boolean }
  | { status: 'rejected' }
  | { status: 'transient_error' };

/**
 * Attempt to recover an existing player identity after session expiration or missing token
 * by redeeming `storedPlayerKey` against `POST /api/player/auth/transfer/use`.
 * Returns `'rejected'` only on explicit HTTP 400 (or malformed key); transient errors keep the key.
 */
export async function recoverSessionWithPlayerKey(
  storedPlayerKey: string,
  onPushPreferences: () => void,
): Promise<PlayerKeyRecoveryResult> {
  if (!/^[0-9a-f]{64}$/i.test(storedPlayerKey)) return { status: 'rejected' };
  try {
    const marker = readClearMarker();
    const local = gatherLocalData();
    const res = await postPlayerTransferUse(
      {
        token: storedPlayerKey,
        stats: local.stats,
        puzzle_states: local.puzzle_states,
      },
      null,
    );
    // Progress was deleted while the request was under way: its answer must not bring it back.
    if (readClearMarker() !== marker) return { status: 'transient_error' };
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, res.token);
    storeConfirmedPlayerKey(storedPlayerKey);
    const sessionCount = res.session_count ?? 1;
    const isLinked = persistLinkedFlag(sessionCount);
    const changed = pullAndMergeData(res, onPushPreferences);
    return {
      status: 'recovered',
      identity: {
        token: res.token,
        playerId: res.player_id,
        playerKey: storedPlayerKey,
        sessionCount,
        isLinked,
      },
      changed,
    };
  } catch (err: unknown) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? (err as { status?: unknown }).status
        : undefined;
    if (status === 400) {
      return { status: 'rejected' };
    }
    return { status: 'transient_error' };
  }
}

let inFlightInitPromise: Promise<PlayerSessionIdentity | null> | null = null;

export function hasInFlightPlayerInit(): boolean {
  return inFlightInitPromise !== null;
}

export function resetInFlightPlayerInit(): void {
  inFlightInitPromise = null;
}

export interface CreatePlayerIdentityOptions {
  pushPendingPreferences?: boolean;
  /** Slots already queued for an immediate `POST /api/player/sync/progress` push right after init. */
  pendingSlots?: ReadonlySet<number>;
}

/**
 * Lazily establish a player identity on the server, deduplicated across concurrent callers.
 * Recovers via `storedPlayerKey` before minting a new player so transient offline/5xx failures
 * never clone an existing player, and persists the final token only after any initial bulk sync.
 */
export async function createOrGetPlayerIdentity(
  onRecovered: (identity: PlayerSessionIdentity, changed?: boolean) => void,
  onPushPreferences: () => void = () => undefined,
  options: CreatePlayerIdentityOptions = {},
): Promise<PlayerSessionIdentity | null> {
  if (inFlightInitPromise) {
    return inFlightInitPromise;
  }

  const existingToken = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
  if (existingToken) {
    return null;
  }

  const shouldPushPreferences = options.pushPendingPreferences !== false;
  const pendingSlots = options.pendingSlots;

  inFlightInitPromise = (async () => {
    const storedPlayerKey = loadStoredToken(PLAYER_KEY_STORAGE_KEY);
    if (storedPlayerKey) {
      const recovery = await recoverSessionWithPlayerKey(
        storedPlayerKey,
        shouldPushPreferences ? onPushPreferences : () => undefined,
      );
      if (recovery.status === 'recovered') {
        onRecovered(recovery.identity, recovery.changed);
        return recovery.identity;
      }
      if (recovery.status === 'transient_error') {
        return null;
      }
      clearStoredAuthCredentials();
    }

    const { player_key, token, player_id } = await postPlayerAuthInit();

    let activeToken = token;
    const marker = readClearMarker();
    const local = gatherLocalData();
    const hasUncoveredLocalProgress =
      local.stats.records.some((r) => !pendingSlots?.has(r.puzzle_number)) ||
      local.puzzle_states.some((s) => !pendingSlots?.has(s.puzzle_number));
    if (hasUncoveredLocalProgress) {
      const res = await postPlayerTransferUse(
        {
          token: player_key,
          stats: local.stats,
          puzzle_states: local.puzzle_states,
        },
        token,
      ).catch(() => undefined);
      if (res?.token) {
        activeToken = res.token;
      }
    }
    // Progress was deleted after it was uploaded: do not adopt the identity that now holds it.
    if (readClearMarker() !== marker) return null;

    saveToStorage(AUTH_TOKEN_STORAGE_KEY, activeToken);
    storeConfirmedPlayerKey(player_key);

    const identity: PlayerSessionIdentity = {
      token: activeToken,
      playerId: player_id,
      playerKey: player_key,
      sessionCount: 1,
      isLinked: false,
    };
    onRecovered(identity, false);
    if (shouldPushPreferences && hasPendingLocalPreferences()) {
      await postSyncPreferences(activeToken, buildLocalPreferences()).catch(() => undefined);
    }
    return identity;
  })().finally(() => {
    inFlightInitPromise = null;
  });

  return inFlightInitPromise;
}
