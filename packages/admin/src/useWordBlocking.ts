import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { normalizeWord } from '@sanakenno/shared';
import { adminBlockWord, adminGetBlocked, adminUnblockWord } from './api/admin-client.js';
import { blockedWordMessage, unblockedWordMessage } from './word-change-message.js';

export interface WordBlockingStatus {
  variant: 'success' | 'error';
  message: string;
}

/**
 * Block words straight from a word list, one tap each. A word tapped while `gameKey` is shown keeps
 * its place in the list, so that nothing moves and another tap can bring it back.
 */
export function useWordBlocking(csrfToken: string | null, gameKey: string) {
  const queryClient = useQueryClient();
  const [touched, setTouched] = useState({ gameKey, words: new Map<string, boolean>() });
  const [status, setStatus] = useState<WordBlockingStatus | null>(null);
  // Quick taps are sent one at a time and in order
  const queue = useRef<Promise<void>>(Promise.resolve());

  const mark = (word: string, blocked: boolean) =>
    setTouched((prev) => ({
      gameKey,
      words: new Map(prev.gameKey === gameKey ? prev.words : []).set(word, blocked),
    }));

  const change = (word: string, blocked: boolean, send: (token: string) => Promise<string>) => {
    if (!csrfToken) return;
    mark(word, blocked);
    queue.current = queue.current.then(async () => {
      try {
        setStatus({ variant: 'success', message: await send(csrfToken) });
      } catch (err: unknown) {
        // Only the game that the word was tapped in shows it
        setTouched((prev) =>
          prev.gameKey === gameKey
            ? { gameKey, words: new Map(prev.words).set(word, !blocked) }
            : prev,
        );
        setStatus({
          variant: 'error',
          message: err instanceof Error ? err.message : 'Sanan muutos epäonnistui',
        });
      }
      for (const key of ['blocked', 'puzzle-variations', 'preview']) {
        void queryClient.invalidateQueries({ queryKey: ['admin', key] });
      }
    });
  };

  const block = (word: string) =>
    change(word, true, async (token) =>
      blockedWordMessage(word, await adminBlockWord(token, word)),
    );

  const unblock = (word: string) =>
    change(word, false, async (token) => {
      const { blocked } = await adminGetBlocked(token);
      const entry = blocked.find((item) => normalizeWord(item.word) === normalizeWord(word));
      if (!entry) throw new Error('Estettyä sanaa ei löydy');
      return unblockedWordMessage(await adminUnblockWord(token, entry.id));
    });

  const words = touched.gameKey === gameKey ? touched.words : new Map<string, boolean>();
  return {
    /** The words of the game, with those blocked here still in the list. */
    withTouched: (listed: string[]) => [...new Set([...listed, ...words.keys()])],
    blockedWords: new Set([...words].filter(([, blocked]) => blocked).map(([word]) => word)),
    status,
    dismissStatus: () => setStatus(null),
    block,
    unblock,
  };
}
