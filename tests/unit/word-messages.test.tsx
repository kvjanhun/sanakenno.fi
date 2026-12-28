import { act, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse } from '@sanakenno/shared';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { puzzleStateKey, saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';

const SLOT = 7;
let puzzle: PuzzleResponse;

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  apiClient: {
    api: {
      puzzle: { $get: async () => ({ ok: true, status: 200, json: async () => puzzle }) },
      player: { auth: { init: { $post: async () => ({ ok: false, status: 400 }) } } },
    },
  },
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
}));

const save = (foundWords: string[]) =>
  saveToStorage(puzzleStateKey(SLOT), {
    foundWords,
    score: foundWords.length,
    hintsUnlocked: [],
    elapsedMs: 0,
    scoreBeforeHints: null,
  });

const submit = async (word: string, meanwhile?: () => void) => {
  useGameStore.setState({ currentWord: word });
  const submission = useGameStore.getState().submitWord();
  meanwhile?.();
  await submission;
};

describe('Messages about a submitted word (Spec 97)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    useGameStore.getState().reset();
    const words = ['kana', 'kala', 'lakana', 'kansallinen'];
    puzzle = {
      center: 'a',
      letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
      word_hashes: await Promise.all(words.map(hashWord)),
      hint_data: {
        word_count: 4,
        pangram_count: 1,
        by_letter: { k: 3, l: 1 },
        by_length: { '4': 2, '6': 1, '11': 1 },
        by_pair: { ka: 3, la: 1 },
      },
      max_score: 26,
      puzzle_number: SLOT,
      display_number: 3,
      total_puzzles: 10,
    };
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['lakana', '+6', 'ok'],
    ['kaaa', 'Ei sanakirjassa', 'notice'],
    ['kana', 'Löysit jo tämän!', 'notice'],
    ['kan', 'Liian lyhyt!', 'error'],
    ['silli', "Kirjain 'A' puuttuu!", 'error'],
    ['kaura', 'Käytä vain annettuja kirjaimia!', 'error'],
  ])('answers "%s" with "%s" as %s', async (word, message, messageType) => {
    save(['kana']);
    await useGameStore.getState().loadPuzzle(puzzle);
    await submit(word);
    expect(useUiStore.getState()).toMatchObject({ message, messageType });
  });

  it('marks a pangram beside its points, in the row and in the open list', async () => {
    save(['kana']);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GameplayView />
      </QueryClientProvider>,
    );
    const found = within(await screen.findByTestId('found-words'));
    await act(() => submit('kansallinen'));

    expect(screen.getByText('+18')).toHaveStyle({ background: 'var(--color-message-ok)' });
    expect(screen.getByText('Pangrammi!')).toHaveStyle({
      background: 'var(--color-message-special)',
      color: 'var(--color-on-message-special)',
    });
    expect(found.getByText('kansallinen')).toHaveStyle({
      backgroundColor: 'var(--color-found-pangram)',
      color: 'var(--color-on-found-pangram)',
    });
    expect(found.getByText('kana')).toHaveStyle({ backgroundColor: 'var(--color-bg-secondary)' });

    act(() => useUiStore.getState().setShowAllFoundWords(true));
    const inList = (word: string) => found.getByText(word).closest('li');
    expect(inList('kansallinen')).toHaveStyle({ color: 'var(--color-on-found-pangram)' });
    expect(inList('kana')).toHaveStyle({ color: 'var(--color-text-primary)' });
  });

  it('gives a notice for a word that another tab finds while this one checks it', async () => {
    await useGameStore.getState().loadPuzzle(puzzle);
    await submit('kana', () => save(['kana']));
    expect(useUiStore.getState()).toMatchObject({
      message: 'Löysit jo tämän!',
      messageType: 'notice',
      lastResubmittedWord: 'kana',
    });
  });

  it('highlights an already found word in the row and in the open list until its message ends', async () => {
    save(['kana', 'kala']);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GameplayView />
      </QueryClientProvider>,
    );
    const found = within(await screen.findByTestId('found-words'));
    const highlighted = () =>
      found
        .getAllByRole('link')
        .filter((link) => link.style.backgroundColor === 'var(--color-refound)')
        .map((link) => link.textContent);
    expect(highlighted()).toEqual([]);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(() => submit('kana'));
    expect(screen.getByText('Löysit jo tämän!')).toHaveStyle({
      background: 'var(--color-message-notice)',
      color: 'var(--color-on-message-notice)',
    });
    expect(highlighted()).toEqual(['kana']);
    act(() => useUiStore.getState().setShowAllFoundWords(true));
    expect(highlighted()).toEqual(['kana']);

    act(() => void vi.advanceTimersByTime(1999));
    expect(screen.getByTestId('message-bar')).toHaveTextContent('Löysit jo tämän!');
    expect(highlighted()).toEqual(['kana']);
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByTestId('message-bar')).not.toHaveTextContent('Löysit jo tämän!');
    expect(highlighted()).toEqual([]);

    // The next message also ends it, although two seconds have not passed
    await act(() => submit('kala'));
    expect(highlighted()).toEqual(['kala']);
    await act(() => submit('lakana'));
    expect(highlighted()).toEqual([]);
  });

  it.each([
    ['right of the fade', { left: 400, right: 450 }, 50 + 450 - (350 - 28)],
    ['under the fade', { left: 290, right: 330 }, 50 + 330 - (350 - 28)],
    ['left of the row', { left: -20, right: 30 }, 50 - (10 + 20)],
    ['already in view', { left: 100, right: 150 }, 50],
  ])('scrolls the row to a highlighted word that is %s', async (_where, box, scrollLeft) => {
    save(['kana', 'kala']);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GameplayView />
      </QueryClientProvider>,
    );
    const word = within(await screen.findByTestId('found-words')).getByText('kana');
    const row = word.parentElement!.parentElement!;
    // jsdom has no layout
    row.getBoundingClientRect = () => ({ left: 10, right: 350 }) as DOMRect;
    word.getBoundingClientRect = () => box as DOMRect;
    row.scrollLeft = 50;

    await act(() => submit('kana'));
    expect(row.scrollLeft).toBe(scrollLeft);
  });
});
