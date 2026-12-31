import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ExtraWordsGame } from '@sanakenno/shared';
import { fetchBonusWords } from '../../api/client.js';
import { cacheBonusHashes, readCachedBonusHashes, type BonusPuzzle } from './bonus-storage.js';
import { useBonusWordsStore } from './useBonusWordsStore.js';

/** Fetch the bonus words of the puzzle on the board when the player has the supporter features. */
export function useBonusWords(
  number: number | null,
  unlocked: boolean,
  game: ExtraWordsGame = 'sanakenno',
): void {
  const { data } = useQuery<{ puzzle: BonusPuzzle; hashes: string[] }>({
    queryKey: ['bonus-words', game, number],
    enabled: unlocked && number !== null,
    networkMode: 'always',
    queryFn: async () => {
      const puzzle = { game, number: number! };
      try {
        const { word_hashes: hashes } = await fetchBonusWords(puzzle.number, game);
        cacheBonusHashes(puzzle, hashes);
        return { puzzle, hashes };
      } catch (err) {
        const cached = readCachedBonusHashes(puzzle);
        if (cached) return { puzzle, hashes: cached };
        throw err;
      }
    },
  });

  useEffect(() => {
    if (unlocked && data) void useBonusWordsStore.getState().load(data.puzzle, data.hashes);
    else useBonusWordsStore.getState().clear();
  }, [unlocked, data]);
}
