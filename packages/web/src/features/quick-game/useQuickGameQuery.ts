import { useQuery } from '@tanstack/react-query';
import { getHelsinkiDateString, type DailyQuickGame } from '@sanakenno/shared';
import { fetchQuickGame } from '../../api/client.js';
import { cacheQuickGame, readCachedQuickGame } from './quick-storage.js';

const STALE_DAY_RETRY_MS = 10_000;

/** The Pikakenno of today (`null`) or of an earlier date. */
export function useQuickGameQuery(date: string | null) {
  return useQuery<DailyQuickGame>({
    queryKey: ['quick-game', date ?? 'today'],
    networkMode: 'always',
    // A day's game never changes once it has arrived
    staleTime: date === null ? 0 : Infinity,
    refetchInterval: ({ state }) =>
      date === null && state.data && state.data.date < getHelsinkiDateString()
        ? STALE_DAY_RETRY_MS
        : false,
    queryFn: async () => {
      try {
        const game = await fetchQuickGame(date);
        cacheQuickGame(game);
        return game;
      } catch (error) {
        const cached = readCachedQuickGame(date ?? getHelsinkiDateString());
        if (cached) return cached;
        throw error;
      }
    },
  });
}
