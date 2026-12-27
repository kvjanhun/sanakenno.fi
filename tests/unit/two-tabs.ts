import { vi } from 'vitest';
import type { PuzzleResponse } from '../../packages/shared/src/index.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import {
  loadFromStorage,
  puzzleStateKey,
  type PersistedPuzzleState,
} from '../../packages/web/src/features/gameplay/storage.js';

export const WORDS = ['kana', 'kala', 'sana', 'laki', 'aika', 'lakana', 'kansallinen'];

export async function buildPuzzle(slot: number, words = WORDS): Promise<PuzzleResponse> {
  return {
    center: 'a',
    letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
    word_hashes: await Promise.all(words.map((w) => hashWord(w))),
    hint_data: {
      word_count: words.length,
      pangram_count: 1,
      by_letter: {},
      by_length: {},
      by_pair: {},
    },
    max_score: 100,
    puzzle_number: slot,
    display_number: slot,
    total_puzzles: 10,
  };
}

const closeCallbacks: Array<() => void> = [];

/** Unload every open tab's puzzle, so its listeners do nothing in later tests. */
export function closeTabs(): void {
  for (const close of closeCallbacks.splice(0)) close();
}

/**
 * Load a separate copy of the web stores, which is what a browser tab is: its own memory over the
 * one shared `localStorage`. No `storage` event is delivered unless a test dispatches it.
 */
export async function openTab(puzzle: PuzzleResponse) {
  vi.resetModules();
  const { useGameStore } = await import('../../packages/web/src/features/gameplay/useGameStore.js');
  const { useUiStore } = await import('../../packages/web/src/features/gameplay/useUiStore.js');
  const { useAuthStore } =
    await import('../../packages/web/src/features/player-sync/useAuthStore.js');
  await useGameStore.getState().loadPuzzle(puzzle);

  const type = (word: string): void => {
    useGameStore.setState({ currentWord: '' });
    for (const letter of word) useGameStore.getState().addLetter(letter);
  };
  closeCallbacks.push(() => useGameStore.getState().reset());
  return {
    game: useGameStore,
    ui: useUiStore,
    auth: useAuthStore,
    type,
    submit: async (word: string): Promise<void> => {
      type(word);
      await useGameStore.getState().submitWord();
    },
    words: (): string[] => [...useGameStore.getState().foundWords].sort(),
    clear: (): Promise<void> => useAuthStore.getState().logout({ clearLocalProgress: true }),
  };
}

export type Tab = Awaited<ReturnType<typeof openTab>>;

export function stored(slot: number): PersistedPuzzleState | null {
  return loadFromStorage<PersistedPuzzleState>(puzzleStateKey(slot));
}

export function storedWordList(slot: number): string[] {
  return [...(stored(slot)?.foundWords ?? [])].sort();
}

export function fireStorageEvent(key: string): void {
  window.dispatchEvent(new StorageEvent('storage', { key }));
}

/** Let hashing that nothing awaits finish, without touching the faked timers. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 40; i++) await hashWord('kana');
}
