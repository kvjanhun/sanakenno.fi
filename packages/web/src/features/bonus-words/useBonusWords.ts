import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchBonusWords } from '../../api/client.js';
import { useSupporterStatus } from '../supporter/useSupporterStatus.js';
import { cacheBonusHashes, readCachedBonusHashes } from './bonus-storage.js';
import { useBonusWordsStore } from './useBonusWordsStore.js';

/** Fetch the bonus words of the puzzle on the board when the player has the supporter features. */
export function useBonusWords(slot: number | null): void {
  const unlocked = useSupporterStatus();
  const { data } = useQuery<{ slot: number; hashes: string[] }>({
    queryKey: ['bonus-words', slot],
    enabled: unlocked && slot !== null,
    networkMode: 'always',
    queryFn: async () => {
      try {
        const { word_hashes: hashes } = await fetchBonusWords(slot!);
        cacheBonusHashes(slot!, hashes);
        return { slot: slot!, hashes };
      } catch (err) {
        const cached = readCachedBonusHashes(slot!);
        if (cached) return { slot: slot!, hashes: cached };
        throw err;
      }
    },
  });

  useEffect(() => {
    if (unlocked && data) void useBonusWordsStore.getState().load(data.slot, data.hashes);
    else useBonusWordsStore.getState().clear();
  }, [unlocked, data]);
}
