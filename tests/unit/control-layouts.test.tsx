import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ControlLayout, PuzzleResponse } from '@sanakenno/shared';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { shareText } from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { SettingsModal } from '../../packages/web/src/features/modals/SettingsModal.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import { skipWelcome } from '../skip-welcome.js';

let puzzle: PuzzleResponse;

vi.mock('../../packages/web/src/features/gameplay/storage.js', async (original) => ({
  ...(await original<object>()),
  shareText: vi.fn(async () => 'clipboard'),
}));

vi.mock('../../packages/web/src/api/client.js', () => ({
  apiClient: {
    api: {
      puzzle: {
        $get: vi.fn(async () => ({ ok: true, status: 200, json: async () => puzzle })),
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

const key = (name: string) => screen.getByRole('button', { name });
const recall = () => key('Palauta viimeisin sana');
const typed = () => useGameStore.getState().currentWord;
/** The events of a tap. The browser leaves the click out when a touchstart was cancelled. */
const tap = (name: string) => {
  const target = key(name);
  fireEvent.pointerDown(target);
  const clicks = fireEvent.touchStart(target);
  fireEvent.pointerUp(target);
  fireEvent.pointerLeave(target);
  if (clicks) fireEvent.click(target);
};
/** Enter on a focused button gives a click without a press. */
const pressFocused = (name: string) => fireEvent.click(key(name));
const type = (word: string) => {
  for (const letter of word) fireEvent.keyDown(window, { key: letter });
};

describe('Layouts of the game keys (Spec 100)', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    window.localStorage.clear();
    skipWelcome();
    useGameStore.getState().reset();
    useDisplaySettingsStore.getState().hydrate();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    puzzle = {
      puzzle_number: 1,
      display_number: 1,
      total_puzzles: 10,
      center: 'a',
      letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
      word_hashes: [await hashWord('kana'), await hashWord('kala')],
      max_score: 100,
      hint_data: {
        word_count: 2,
        pangram_count: 0,
        by_letter: { k: 2 },
        by_length: { '4': 2 },
        by_pair: {},
        matrix: { k: { '4': 2 } },
      },
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(shareText).mockClear();
  });

  const renderGame = async (layout: ControlLayout) => {
    act(() => useDisplaySettingsStore.getState().setControlLayout(layout));
    render(
      <QueryClientProvider client={queryClient}>
        <GameplayView />
      </QueryClientProvider>,
    );
    await screen.findByTestId('hex-cell-a');
  };

  it.each(['below', 'side', 'word'] as const)(
    'works by touch and by keyboard in "%s"',
    async (layout) => {
      await renderGame(layout);
      for (const use of [tap, pressFocused]) {
        type('kan');
        use('Poista');
        expect(typed()).toBe('ka');

        const spins = screen.getByTestId('outer-hex-group');
        use('Sekoita');
        expect(screen.getByTestId('outer-hex-group')).not.toBe(spins);

        use('Jaa');
        expect(await screen.findByText('Kopioitu!')).toBeInTheDocument();

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(typed()).toBe('');
      }
      expect(shareText).toHaveBeenCalledTimes(2);

      type('kana');
      tap('OK');
      await waitFor(() => expect(useGameStore.getState().foundWords).toEqual(new Set(['kana'])));

      type('kal');
      vi.useFakeTimers();
      fireEvent.pointerDown(key('Poista'));
      expect(typed()).toBe('ka');
      act(() => vi.advanceTimersByTime(400));
      expect(typed()).toBe('');
      vi.useRealTimers();

      type('kala');
      pressFocused('OK');
      await waitFor(() => expect(key('OK')).toBeDisabled()); // every word found
      expect(key('Poista')).toBeDisabled();
      expect(key('Sekoita')).toBeDisabled();
      expect(key('Jaa')).toBeEnabled();
      if (layout === 'side') expect(recall()).toBeDisabled();
    },
  );

  it.each([
    ['below', ['Poista', 'Sekoita', 'Jaa', 'OK']],
    ['word', ['Sekoita', 'Poista', 'OK']],
  ] as const)('mirrors "%s" for the left hand, also for keyboard focus', async (layout, names) => {
    await renderGame(layout);
    const area = within(screen.getByRole('main'));
    const order = () =>
      area
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? '')
        .filter((name) => (names as readonly string[]).includes(name));
    expect(order()).toEqual(names);
    act(() => useDisplaySettingsStore.getState().setLeftHanded(true));
    expect(order()).toEqual([...names].reverse());

    type('kan');
    tap('Poista');
    expect(typed()).toBe('ka');
  });

  it('swaps the sides of the keys beside the honeycomb for the left hand', async () => {
    await renderGame('side');
    const onLeft = (name: string) => key(name).style.left === '0px';
    const large = ['Poista', 'Sekoita', 'OK'];
    expect(large.map(onLeft)).toEqual([false, false, false]);
    expect(onLeft('Palauta viimeisin sana')).toBe(true);

    act(() => useDisplaySettingsStore.getState().setLeftHanded(true));
    expect(large.map(onLeft)).toEqual([true, true, true]);
    expect(onLeft('Palauta viimeisin sana')).toBe(false);
    expect(key('Jaa').parentElement!.style.right).toBe('0px');

    type('kan');
    tap('Poista');
    expect(typed()).toBe('ka');
  });

  it('brings back the last submitted word, accepted or not, until the board changes', async () => {
    await renderGame('side');
    expect(recall()).toBeDisabled();
    type('kana');
    expect(recall()).toBeDisabled();
    tap('OK');
    await waitFor(() => expect(typed()).toBe(''));
    tap('Palauta viimeisin sana');
    expect(typed()).toBe('kana');

    fireEvent.keyDown(window, { key: 'Escape' });
    type('kanis');
    tap('OK');
    await screen.findByText('Ei sanakirjassa');
    // Recalled before the message ends, the word can be edited and does not disappear with it
    tap('Palauta viimeisin sana');
    tap('Poista');
    expect(typed()).toBe('kani');

    puzzle = { ...puzzle, puzzle_number: 2 };
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(useGameStore.getState().puzzle?.puzzle_number).toBe(2));
    expect(recall()).toBeDisabled();
  });

  it('has the share key in the word bar layout before the first word too', async () => {
    await renderGame('word');
    expect(screen.queryByTestId('found-words')).toBeNull();
    expect(key('Jaa')).toBeEnabled();
    expect(
      within(screen.getByTestId('word-bar')).queryByRole('button', { name: 'Jaa' }),
    ).toBeNull();
  });

  it('is chosen in the settings, survives a reload', () => {
    render(<SettingsModal show onClose={vi.fn()} />);
    const choices = within(screen.getByRole('radiogroup', { name: 'Pelipainikkeet' }));
    const choice = (name: string) => choices.getByRole('radio', { name });
    expect(choice('Kennon alla')).toBeChecked();

    fireEvent.click(choice('Sanan vieressä'));
    act(() => useDisplaySettingsStore.setState({ controlLayout: 'below' }));
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(choice('Sanan vieressä')).toBeChecked();

    const hand = (name: string) =>
      within(screen.getByRole('radiogroup', { name: 'Kätisyys' })).getByRole('radio', { name });
    expect(hand('Oikeakätinen')).toBeChecked();
    fireEvent.click(hand('Vasenkätinen'));
    act(() => useDisplaySettingsStore.setState({ leftHanded: false }));
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(hand('Vasenkätinen')).toBeChecked();
    expect(choice('Sanan vieressä')).toBeChecked();

    window.localStorage.setItem('sanakenno_control_layout', '"unknown"');
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(choice('Kennon alla')).toBeChecked();
  });
});
