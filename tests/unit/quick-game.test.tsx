import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse, QuickGame } from '@sanakenno/shared';
import { App } from '../../packages/web/src/App.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';

const GAME: QuickGame = {
  center: 'a',
  letters: ['a', 'i', 'k', 'l', 's'],
  words: ['aika', 'kala', 'lasi', 'sakila'],
  custom_words: ['sakila'],
};
const server = vi.hoisted(() => ({
  unlocked: true,
  puzzle: null as PuzzleResponse | null,
  telemetry: vi.fn(),
}));
const fetchQuickGame = vi.hoisted(() => vi.fn());

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  apiClient: {
    api: {
      puzzle: {
        $get: async () => ({
          ok: server.puzzle !== null,
          status: server.puzzle ? 200 : 500,
          json: async () => server.puzzle,
        }),
      },
      player: { auth: { init: { $post: async () => ({ ok: false, status: 400 }) } } },
    },
  },
  fetchSupporterStatus: async () => ({ unlocked: server.unlocked }),
  fetchBonusWords: async () => ({ puzzle_number: 1, word_hashes: [] }),
  fetchQuickGame,
  postAchievement: server.telemetry,
  postFailedGuess: server.telemetry,
  postWordFind: server.telemetry,
}));

const type = (word: string) => {
  for (const key of [...word, 'Enter']) fireEvent.keyDown(window, { key });
};
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const clock = () => screen.getByRole('timer').textContent;
/** The view is loaded lazily, which takes longer when all the tests run at once. */
const SLOW = { timeout: 4000 };
const startGame = async (button: string) => {
  fireEvent.click(await screen.findByRole('button', { name: button }, SLOW));
  await screen.findByRole('timer', undefined, SLOW);
};

describe('Pikakenno (Spec 106)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/pika';
    server.unlocked = true;
    server.puzzle = null;
    server.telemetry.mockClear();
    fetchQuickGame.mockReset().mockResolvedValue(GAME);
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '';
  });

  it('adds points and time for words, and ends with the missed words when time runs out', async () => {
    render(<App />);
    await startGame('Aloita');
    pass(20_000);
    expect(clock()).toMatch(/^0:(40|39)$/);

    type('aika');
    pass(200);
    expect(clock()).toMatch(/^0:(45|44)$/);
    type('sakila');
    pass(200);
    expect(clock()).toMatch(/^(1:00|0:59)$/);
    // 1 for four letters, and 6 + 7 for a word with every letter
    expect(screen.getByTestId('quick-score')).toHaveTextContent('14 p');

    type('aika');
    expect(screen.getByText('Löysit jo tämän!')).toBeInTheDocument();
    type('kissa');
    expect(screen.getByText('Ei sanakirjassa')).toBeInTheDocument();
    expect(screen.getByTestId('quick-score')).toHaveTextContent('14 p');

    pass(61_000);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    const missed = within(screen.getByRole('region', { name: 'Jäi löytämättä' }));
    expect(missed.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['kala', 'lasi']);
  });

  it('saves the time of the daily board when it opens, and then leaves the board alone', async () => {
    server.puzzle = {
      center: 'a',
      letters: ['a', 'i', 'k', 'l', 'n', 'o', 's'],
      word_hashes: await Promise.all(['aika', 'kala', 'lasi', 'sana'].map(hashWord)),
      hint_data: {
        word_count: 4,
        pangram_count: 0,
        by_letter: { a: 1, k: 1, l: 1, s: 1 },
        by_length: { '4': 4 },
        by_pair: { ai: 1, ka: 1, la: 1, sa: 1 },
      },
      max_score: 4,
      puzzle_number: 9,
      display_number: 9,
      total_puzzles: 10,
    };
    window.location.hash = '';
    render(<App />);
    await screen.findByTestId('hex-cell-o', undefined, SLOW);
    type('sana');
    await waitFor(() => expect(useGameStore.getState().foundWords.size).toBe(1));
    // Less than the interval between the timer's own saves
    pass(9_000);
    const stored = () =>
      JSON.parse(window.localStorage.getItem('sanakenno_state_9')!) as { elapsedMs: number };
    expect(stored().elapsedMs).toBeLessThan(5_000);

    window.location.hash = '#/pika';
    await startGame('Aloita');
    expect(stored().elapsedMs).toBeGreaterThanOrEqual(9_000);
    const allStorage = () =>
      JSON.stringify(
        Object.entries(window.localStorage).filter(([key]) => key !== 'sanakenno_quick_best'),
      );
    const before = allStorage();
    server.telemetry.mockClear();
    const queueSync = vi.spyOn(useAuthStore.getState(), 'syncProgressDebounced');

    // The daily puzzle has these words too
    GAME.words.forEach(type);
    expect(await screen.findByText('Kaikki sanat löydetty!')).toBeInTheDocument();
    pass(30_000);
    expect(allStorage()).toBe(before);
    expect([...useGameStore.getState().foundWords]).toEqual(['sana']);
    expect(server.telemetry).not.toHaveBeenCalled();
    expect(queueSync).not.toHaveBeenCalled();
    queueSync.mockRestore();
  });

  it('releases a letter that is held down when the time runs out', async () => {
    render(<App />);
    await startGame('Aloita');
    fireEvent.pointerDown(screen.getByTestId('hex-cell-k'), { button: 0 });
    expect(useUiStore.getState().pressedHexIndex).not.toBeNull();
    pass(61_000);
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    expect(useUiStore.getState().pressedHexIndex).toBeNull();
  });

  it('stops the clock while the page is hidden', async () => {
    render(<App />);
    await startGame('Aloita');
    pass(10_000);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    pass(120_000);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    pass(200);
    expect(clock()).toMatch(/^0:(50|49)$/);
    hidden.mockRestore();
  });

  it('ends when every word is found, and keeps only a better score', async () => {
    render(<App />);
    await startGame('Aloita');
    GAME.words.forEach(type);
    expect(await screen.findByText('Kaikki sanat löydetty!')).toBeInTheDocument();
    expect(screen.getByText('Uusi ennätys!')).toBeInTheDocument();

    await startGame('Pelaa uudestaan');
    expect(screen.getByTestId('quick-score')).toHaveTextContent('0 p');
    type('kala');
    pass(66_000);
    expect(screen.getByText('Ennätyksesi on 16 p')).toBeInTheDocument();

    act(() => clearAllLocalProgress());
    expect(window.localStorage.getItem('sanakenno_quick_best')).toBeNull();
  });

  it('tells when a game cannot be fetched and lets the player try again', async () => {
    fetchQuickGame.mockRejectedValueOnce(new Error('offline'));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Aloita' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pelin haku epäonnistui');
    await startGame('Aloita');
  });

  it('opens from the settings only for those who have it', async () => {
    window.location.hash = '';
    render(<App />);
    act(() => useUiStore.getState().setShowSettings(true));
    fireEvent.click(await screen.findByTestId('open-quick-game-button'));
    expect(await screen.findByRole('button', { name: 'Aloita' })).toBeInTheDocument();
    cleanup();

    window.localStorage.clear();
    server.unlocked = false;
    window.location.hash = '#/pika';
    vi.resetModules();
    const { App: LockedApp } = await import('../../packages/web/src/App.js');
    const { useUiStore: lockedUi } =
      await import('../../packages/web/src/features/gameplay/useUiStore.js');
    render(<LockedApp />);
    await waitFor(() =>
      expect(window.localStorage.getItem('sanakenno_supporter_unlocked')).toBe('false'),
    );
    expect(screen.queryByRole('button', { name: 'Aloita' })).toBeNull();
    act(() => lockedUi.getState().setShowSettings(true));
    expect(await screen.findByText('Versiohistoria')).toBeInTheDocument();
    expect(screen.queryByTestId('open-quick-game-button')).toBeNull();
  });
});
