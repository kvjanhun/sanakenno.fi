import { useQuery } from '@tanstack/react-query';
import { fetchSupporterStatus } from '../../api/client.js';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';

/** The last answer of the server, for playing offline. */
const SUPPORTER_UNLOCKED_KEY = 'sanakenno_supporter_unlocked';

/** Whether this player has the supporter features. Until the server answers, its last answer counts. */
export function useSupporterStatus(): boolean {
  const { data } = useQuery<boolean>({
    queryKey: ['supporter'],
    networkMode: 'always',
    placeholderData: () => loadFromStorage<boolean>(SUPPORTER_UNLOCKED_KEY) === true,
    staleTime: Infinity,
    // The stored answer stands in only until the server can be reached
    refetchOnReconnect: 'always',
    queryFn: async () => {
      try {
        const { unlocked } = await fetchSupporterStatus();
        saveToStorage(SUPPORTER_UNLOCKED_KEY, unlocked);
        return unlocked;
      } catch {
        return loadFromStorage<boolean>(SUPPORTER_UNLOCKED_KEY) === true;
      }
    },
  });
  return data === true;
}
