import { useCallback, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import type { SupporterStatusResponse } from '@sanakenno/shared';
import { fetchSupporterStatus } from '../../api/client.js';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { usePaletteStore } from '../theme/usePaletteStore.js';

/** The last answer of the server, for playing offline. */
const STATUS_KEY = 'sanakenno_feature_status';

const readStoredStatus = () => loadFromStorage<SupporterStatusResponse>(STATUS_KEY);

/** Monotonic sequence counter for status fetches and direct authoritative updates. */
let statusRequestSeq = 0;
let appliedStatusSeq = 0;

export interface SupporterStoreState {
  unlocked: boolean;
  quickGame: boolean;
  themesLocked: boolean;
  checkoutAvailable: boolean;
  supporterSince: string | null;
  status: SupporterStatusResponse | null;
  appliedSeq: number;
  /**
   * Apply a status snapshot. When `seq` is provided (from an async GET), stale
   * snapshots older than the latest applied status are ignored. When omitted
   * (direct authoritative update such as demo-complete), the sequence advances
   * so older in-flight GETs cannot overwrite it.
   */
  applyStatus: (status: SupporterStatusResponse, seq?: number) => boolean;
  hydrate: () => void;
}

function stateFromStatus(status: SupporterStatusResponse | null) {
  return {
    unlocked: status?.unlocked === true,
    quickGame: status ? status.quick_game === true : true,
    themesLocked: status?.themes_locked === true,
    checkoutAvailable: status?.checkout_available === true,
    supporterSince: status?.supporter_since ?? null,
    status,
  };
}

/** Reactive mirror of `/api/supporter`, used by modals and screenshot previews. */
export const useSupporterStore = create<SupporterStoreState>()((set) => ({
  ...stateFromStatus(readStoredStatus()),
  appliedSeq: appliedStatusSeq,
  applyStatus: (status, seq) => {
    if (seq !== undefined) {
      if (seq <= appliedStatusSeq) return false;
      appliedStatusSeq = seq;
    } else {
      const next = ++statusRequestSeq;
      appliedStatusSeq = next;
    }
    saveToStorage(STATUS_KEY, status);
    usePaletteStore.getState().setLocked(status.themes_locked === true);
    set({ ...stateFromStatus(status), appliedSeq: appliedStatusSeq });
    return true;
  },
  hydrate: () => {
    const stored = readStoredStatus();
    set(stateFromStatus(stored));
  },
}));

function currentStatusFromStore(): SupporterStatusResponse {
  const s = useSupporterStore.getState();
  return {
    unlocked: s.unlocked,
    quick_game: s.quickGame,
    themes_locked: s.themesLocked,
    checkout_available: s.checkoutAvailable,
    supporter_since: s.supporterSince,
  };
}

async function fetchAndApplySupporterStatus(
  withFallback: boolean,
): Promise<SupporterStatusResponse | null> {
  const seq = ++statusRequestSeq;
  try {
    const status = await fetchSupporterStatus();
    if (!useSupporterStore.getState().applyStatus(status, seq)) {
      return currentStatusFromStore();
    }
    return status;
  } catch {
    if (!withFallback) return null;
    if (seq <= appliedStatusSeq) return currentStatusFromStore();
    appliedStatusSeq = seq;
    const fallback = readStoredStatus() ?? {
      unlocked: false,
      quick_game: true,
      themes_locked: false,
      checkout_available: false,
      supporter_since: null,
    };
    useSupporterStore.setState({
      ...stateFromStatus(fallback),
      appliedSeq: appliedStatusSeq,
    });
    return fallback;
  }
}

/**
 * What is open to this player. Until the server answers, its last answer counts, and null means
 * that there is none yet. Authoritative store updates applied after mount (e.g. demo-complete or
 * `refresh()`) are reflected immediately without bumping `syncRevision` or double-fetching.
 */
function useFeatureStatus(): SupporterStatusResponse | null {
  const playerId = useAuthStore((s) => s.playerId);
  const syncRevision = useAuthStore((s) => s.syncRevision);
  const mountSeqRef = useRef<number | null>(null);
  if (mountSeqRef.current === null) {
    mountSeqRef.current = useSupporterStore.getState().appliedSeq;
  }
  const storeSeq = useSupporterStore((s) => s.appliedSeq);
  const storeStatus = useSupporterStore((s) => s.status);

  const { data, isPlaceholderData } = useQuery<SupporterStatusResponse | null>({
    queryKey: ['supporter', playerId, syncRevision],
    networkMode: 'always',
    placeholderData: readStoredStatus,
    staleTime: Infinity,
    // The stored answer stands in only until the server can be reached
    refetchOnReconnect: 'always',
    queryFn: () => fetchAndApplySupporterStatus(true),
  });

  if (storeSeq > mountSeqRef.current && storeStatus) {
    return storeStatus;
  }
  return data === undefined || (isPlaceholderData && !data) ? null : data;
}

/** Whether this player has the supporter features. */
export function useSupporterStatus(): boolean {
  return useFeatureStatus()?.unlocked === true;
}

/** Whether Pikakenno is open, or null while it is not known. */
export function useQuickGameOpen(): boolean | null {
  const status = useFeatureStatus();
  return status && status.quick_game === true;
}

export interface SupporterInfo {
  unlocked: boolean;
  themesLocked: boolean;
  checkoutAvailable: boolean;
  supporterSince: string | null;
  refresh: () => Promise<void>;
}

/** Full supporter state and refresh trigger without requiring a React Query context. */
export function useSupporterInfo(): SupporterInfo {
  const unlocked = useSupporterStore((s) => s.unlocked);
  const themesLocked = useSupporterStore((s) => s.themesLocked);
  const checkoutAvailable = useSupporterStore((s) => s.checkoutAvailable);
  const supporterSince = useSupporterStore((s) => s.supporterSince);

  const refresh = useCallback(async () => {
    await fetchAndApplySupporterStatus(false);
  }, []);

  return { unlocked, themesLocked, checkoutAvailable, supporterSince, refresh };
}

/**
 * Handle return parameters (`?supporter=success` or `?supporter=demo&token=...`) after checkout.
 * Passes any pending staging demo token so `SupporterModal` can present its confirmation step,
 * and reports in-flight status verification when returning from `?supporter=success`.
 */
export function useSupporterReturn(
  onOpen: (demoToken?: string, missingDemoToken?: boolean) => void,
  onSuccessCheckingChange?: (checking: boolean) => void,
): void {
  const { refresh } = useSupporterInfo();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const state = params.get('supporter');
    if (state !== 'success' && state !== 'demo') return;
    const rawToken = state === 'demo' ? params.get('token') : null;
    const trimmedToken = rawToken?.trim() ?? '';
    const demoToken = state === 'demo' && trimmedToken.length > 0 ? trimmedToken : undefined;
    const missingDemoToken = state === 'demo' && trimmedToken.length === 0;
    params.delete('supporter');
    params.delete('token');
    const query = params.toString();
    const cleanUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', cleanUrl);
    if (state === 'success') {
      onSuccessCheckingChange?.(true);
      void refresh().finally(() => {
        onSuccessCheckingChange?.(false);
      });
    }
    onOpen(demoToken, missingDemoToken);
  }, [onOpen, onSuccessCheckingChange, refresh]);
}
