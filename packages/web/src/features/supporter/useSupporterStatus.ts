import { useCallback, useEffect } from 'react';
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

export interface SupporterStoreState {
  unlocked: boolean;
  quickGame: boolean;
  themesLocked: boolean;
  checkoutAvailable: boolean;
  supporterSince: string | null;
  applyStatus: (status: SupporterStatusResponse) => void;
  hydrate: () => void;
}

function stateFromStatus(status: SupporterStatusResponse | null) {
  return {
    unlocked: status?.unlocked === true,
    quickGame: status ? status.quick_game === true : true,
    themesLocked: status?.themes_locked === true,
    checkoutAvailable: status?.checkout_available === true,
    supporterSince: status?.supporter_since ?? null,
  };
}

/** Reactive mirror of `/api/supporter`, used by modals and screenshot previews. */
export const useSupporterStore = create<SupporterStoreState>()((set) => ({
  ...stateFromStatus(readStoredStatus()),
  applyStatus: (status) => {
    saveToStorage(STATUS_KEY, status);
    usePaletteStore.getState().setLocked(status.themes_locked === true);
    set(stateFromStatus(status));
  },
  hydrate: () => {
    const stored = readStoredStatus();
    set(stateFromStatus(stored));
  },
}));

/**
 * What is open to this player. Until the server answers, its last answer counts, and null means
 * that there is none yet.
 */
function useFeatureStatus(): SupporterStatusResponse | null {
  const playerId = useAuthStore((s) => s.playerId);
  const syncRevision = useAuthStore((s) => s.syncRevision);
  const { data, isPlaceholderData } = useQuery<SupporterStatusResponse | null>({
    queryKey: ['supporter', playerId, syncRevision],
    networkMode: 'always',
    placeholderData: readStoredStatus,
    staleTime: Infinity,
    // The stored answer stands in only until the server can be reached
    refetchOnReconnect: 'always',
    queryFn: async () => {
      try {
        const status = await fetchSupporterStatus();
        useSupporterStore.getState().applyStatus(status);
        return status;
      } catch {
        const fallback = readStoredStatus() ?? {
          unlocked: false,
          quick_game: true,
          themes_locked: false,
          checkout_available: false,
          supporter_since: null,
        };
        useSupporterStore.setState(stateFromStatus(fallback));
        return fallback;
      }
    },
  });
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
    try {
      const status = await fetchSupporterStatus();
      useSupporterStore.getState().applyStatus(status);
      useAuthStore.getState().bumpSyncRevision();
    } catch {
      // Keep the last known state when offline
    }
  }, []);

  return { unlocked, themesLocked, checkoutAvailable, supporterSince, refresh };
}

/**
 * Handle return parameters (`?supporter=success` or `?supporter=demo&token=...`) after checkout.
 * Passes any pending staging demo token so `SupporterModal` can present its confirmation step.
 */
export function useSupporterReturn(onOpen: (demoToken?: string) => void): void {
  const { refresh } = useSupporterInfo();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const state = params.get('supporter');
    if (state !== 'success' && state !== 'demo') return;
    const demoToken = state === 'demo' ? (params.get('token') ?? undefined) : undefined;
    params.delete('supporter');
    params.delete('token');
    const query = params.toString();
    const cleanUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
    if (state === 'success') {
      void refresh();
    }
    onOpen(demoToken);
  }, [onOpen, refresh]);
}
