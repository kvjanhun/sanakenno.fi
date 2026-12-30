import { useQuery } from '@tanstack/react-query';
import type { SupporterStatusResponse } from '@sanakenno/shared';
import { fetchSupporterStatus } from '../../api/client.js';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { usePaletteStore } from '../theme/usePaletteStore.js';

/** The last answer of the server, for playing offline. */
const STATUS_KEY = 'sanakenno_feature_status';

const readStoredStatus = () => loadFromStorage<SupporterStatusResponse>(STATUS_KEY);

/**
 * What is open to this player. Until the server answers, its last answer counts, and null means
 * that there is none yet.
 */
function useFeatureStatus(): SupporterStatusResponse | null {
  const { data, isPlaceholderData } = useQuery<SupporterStatusResponse | null>({
    queryKey: ['supporter'],
    networkMode: 'always',
    placeholderData: readStoredStatus,
    staleTime: Infinity,
    // The stored answer stands in only until the server can be reached
    refetchOnReconnect: 'always',
    queryFn: async () => {
      try {
        const status = await fetchSupporterStatus();
        saveToStorage(STATUS_KEY, status);
        usePaletteStore.getState().setLocked(status.themes_locked === true);
        return status;
      } catch {
        return readStoredStatus() ?? { unlocked: false, quick_game: false, themes_locked: false };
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
