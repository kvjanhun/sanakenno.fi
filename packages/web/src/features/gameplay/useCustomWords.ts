import { useEffect, useState } from 'react';
import { normalizeWord } from '@sanakenno/shared';
import { hashWord } from './hash.js';

const NO_WORDS: ReadonlySet<string> = new Set<string>();

/**
 * Return which of `words` are custom words (absent from Kotus). The API sends them only as
 * hashes, so the player's own words are hashed and compared.
 */
export function useCustomWords(
  words: readonly string[],
  customWordHashes: readonly string[] | undefined,
): ReadonlySet<string> {
  const [customWords, setCustomWords] = useState<ReadonlySet<string>>(NO_WORDS);
  const hasCustomWords = customWordHashes !== undefined && customWordHashes.length > 0;

  // Callers rebuild the array on every render; its contents decide when to hash again
  const wordsKey = words.join(' ');

  useEffect(() => {
    if (!hasCustomWords || !wordsKey) return;
    let cancelled = false;
    const hashes = new Set(customWordHashes);
    void Promise.all(
      wordsKey
        .split(' ')
        .map(async (word) => (hashes.has(await hashWord(normalizeWord(word))) ? word : null)),
    ).then((matches) => {
      if (!cancelled) setCustomWords(new Set(matches.filter((w) => w !== null)));
    });
    return () => {
      cancelled = true;
    };
  }, [wordsKey, customWordHashes, hasCustomWords]);

  return hasCustomWords ? customWords : NO_WORDS;
}
