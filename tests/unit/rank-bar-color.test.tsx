import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse } from '@sanakenno/shared';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { puzzleStateKey } from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { RankBarFill } from '../../packages/web/src/features/gameplay/RankBarFill.js';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';

let mockPuzzleData: PuzzleResponse | null = null;

vi.mock('../../packages/web/src/api/client.js', () => ({
  apiClient: {
    api: {
      puzzle: {
        $get: vi.fn(async () => ({ ok: true, status: 200, json: async () => mockPuzzleData })),
      },
      player: {
        me: { $get: vi.fn(async () => ({ ok: false, status: 401 })) },
        auth: { init: { $post: vi.fn(async () => ({ ok: false, status: 400 })) } },
      },
    },
  },
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
}));

describe('Rank color of the progress bar (Spec 89)', () => {
  it('does not fade when the rank falls on the same board', () => {
    const { rerender } = render(<RankBarFill rank="Onnistuja" progress={25} />);
    rerender(<RankBarFill rank="Hyvä alku" progress={5} />);
    expect(screen.queryByTestId('rank-color-fade')).not.toBeInTheDocument();
    rerender(<RankBarFill rank="Onnistuja" progress={25} />);
    expect(screen.getByTestId('rank-color-fade')).toBeInTheDocument();
  });

  let queryClient: QueryClient;

  beforeEach(async () => {
    window.localStorage.clear();
    useGameStore.getState().reset();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockPuzzleData = {
      puzzle_number: 1,
      display_number: 1,
      total_puzzles: 10,
      center: 'a',
      letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
      word_hashes: [await hashWord('kana'), await hashWord('kansallinen'), await hashWord('kala')],
      max_score: 100,
      hint_data: {
        word_count: 3,
        pangram_count: 1,
        by_letter: { k: 3 },
        by_length: { '4': 2, '11': 1 },
        by_pair: {},
        matrix: { k: { '4': 2, '11': 1 } },
        pangram_details: [{ length: 11, first_letter: 'k' }],
        suffixes: { inen: 1 },
      },
    };
  });

  it('changes the bar color only when a word reaches a new rank, and fades it only then', async () => {
    const fill = () => screen.getByTestId('rank-progress-fill');
    const barColor = () => fill().style.backgroundColor;
    const boardRank = () => document.documentElement.dataset.rank; // Spec 98
    const submit = (word: string) => {
      for (const key of [...word, 'Enter']) fireEvent.keyDown(window, { key });
    };
    const view = () => (
      <QueryClientProvider client={queryClient}>
        <GameplayView />
      </QueryClientProvider>
    );
    // Saved progress is read after the board is drawn, so the rank rises on load: no fade.
    window.localStorage.setItem(
      puzzleStateKey(1),
      JSON.stringify({ foundWords: ['kansallinen'], score: 18, hintsUnlocked: [] }),
    );
    const { unmount } = render(view());
    await waitFor(() =>
      expect(screen.getByTestId('rank-button')).toHaveTextContent('Nyt mennään!'),
    );
    const savedRankColor = barColor();
    expect(boardRank()).toBe('10');
    expect(screen.queryByTestId('rank-color-fade')).not.toBeInTheDocument();

    // 18 + 1 = 19 points of 100: still the same rank
    submit('kana');
    await waitFor(() =>
      expect(screen.getByTestId('score-display')).toHaveTextContent('19 pistettä'),
    );
    expect(barColor()).toBe(savedRankColor);
    expect(screen.queryByTestId('rank-color-fade')).not.toBeInTheDocument();

    // 20 points reach "Onnistuja"; the old color fades out over the new one
    submit('kala');
    await waitFor(() => expect(screen.getByTestId('rank-button')).toHaveTextContent('Onnistuja'));
    expect(barColor()).not.toBe(savedRankColor);
    expect(boardRank()).toBe('20');
    expect(screen.getByTestId('rank-color-fade').style.backgroundColor).toBe(savedRankColor);

    // Another puzzle with a higher rank is not a rise
    mockPuzzleData = { ...mockPuzzleData!, puzzle_number: 2, max_score: 20 };
    window.localStorage.setItem(
      puzzleStateKey(2),
      JSON.stringify({ foundWords: ['kansallinen'], score: 18, hintsUnlocked: [] }),
    );
    await act(() => queryClient.invalidateQueries());
    await waitFor(() =>
      expect(screen.getByTestId('rank-button')).toHaveTextContent('Ällistyttävä'),
    );
    expect(boardRank()).toBe('70');
    expect(screen.queryByTestId('rank-color-fade')).not.toBeInTheDocument();
    unmount();
  });
});
