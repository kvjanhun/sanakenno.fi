import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_TOKEN_STORAGE_KEY,
  STATS_STORAGE_KEY,
  type DailyQuickGame,
  type PuzzleResponse,
} from '@sanakenno/shared';
import { App, queryClient as queryCache } from '../../packages/web/src/App.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { QUICK_TIP_DELAY_MS } from '../../packages/web/src/features/gameplay/QuickGameTip.js';
import { EXAMPLE_BREAK_MS } from '../../packages/web/src/features/welcome/WelcomeDrawings.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { readAllQuickDays } from '../../packages/web/src/features/quick-game/quick-storage.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { skipWelcome } from '../skip-welcome.js';

const GAME: DailyQuickGame = {
  number: 12,
  date: '2027-01-10',
  center: 'a',
  letters: ['a', 'i', 'k', 'l', 's'],
  words: ['aika', 'kala', 'lasi', 'sakila'],
  custom_words: [],
  max_score: 16,
};
const server = vi.hoisted(() => ({ puzzle: null as PuzzleResponse | null }));

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  apiClient: {
    api: {
      puzzle: { $get: async () => ({ ok: true, status: 200, json: async () => server.puzzle }) },
      player: { auth: { init: { $post: async () => ({ ok: false, status: 400 }) } } },
    },
  },
  fetchSupporterStatus: async () => ({ unlocked: false, quick_game: true, themes_locked: false }),
  fetchBonusWords: async () => ({ puzzle_number: 1, word_hashes: [] }),
  fetchQuickGame: async () => GAME,
  fetchPlayerSync: async () => null,
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncQuickDay: async () => null,
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
}));

const SLOW = { timeout: 4000 };
const SANAKENNO = 'Tee sanoja kennon kirjaimista';
const PIKAKENNO = 'Viisi kirjainta, minuutti aikaa!';
const welcome = (name: string) => screen.queryByRole('dialog', { name });
const findWelcome = (name: string) => screen.findByRole('dialog', { name }, SLOW);
const seen = (game: string) => window.localStorage.getItem(`sanakenno_welcome_seen_${game}`);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** React listens to the prefixed event in jsdom, which has no `animation` style. */
const endAnimation = (element: HTMLElement) =>
  fireEvent(element, new Event('webkitAnimationEnd', { bubbles: true }));
const board = () => screen.findByRole('group', { name: /Kirjainkenno/i }, SLOW);
const quickStart = () => screen.findByTestId('quick-start', undefined, SLOW);
const open = (path: string) => {
  cleanup();
  queryCache.clear();
  useGameStore.getState().reset();
  window.history.replaceState(null, '', path);
  render(<App />);
};

describe('Rules on the first visit (Spec 129)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    server.puzzle = {
      puzzle_number: 1,
      display_number: 1,
      total_puzzles: 10,
      center: 'a',
      letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
      word_hashes: [await hashWord('kana')],
      max_score: 1,
      hint_data: {
        word_count: 1,
        pangram_count: 0,
        by_letter: { k: 1 },
        by_length: { '4': 1 },
        by_pair: {},
        matrix: { k: { '4': 1 } },
        pangram_details: [],
        suffixes: {},
      },
    };
  });
  afterEach(() => {
    cleanup();
    queryCache.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  it('shows once in each game, and takes no letters meanwhile', async () => {
    open('/');
    await findWelcome(SANAKENNO);
    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByTestId('word-input')).not.toHaveTextContent('K');
    press('Pelaa');
    expect(welcome(SANAKENNO)).toBeNull();
    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByTestId('word-input')).toHaveTextContent('K');

    open('/');
    await board();
    expect(welcome(SANAKENNO)).toBeNull();

    open('/pikakenno');
    await findWelcome(PIKAKENNO);
  });

  it.each([
    [
      'found words',
      'sanakenno_state_1',
      { foundWords: ['kana'], score: 1, hintsUnlocked: [], timestamp: 0 },
    ],
    ['revealed answers', 'revealed_7', true],
    [
      'open hints',
      'sanakenno_state_7',
      { foundWords: [], score: 0, hintsUnlocked: ['summary'], timestamp: 0 },
    ],
    ['statistics', STATS_STORAGE_KEY, { records: [{ puzzle_number: 7 }], version: 1 }],
    ['an account', AUTH_TOKEN_STORAGE_KEY, 'b'.repeat(64)],
  ])('is not for a player with %s', async (_name, key, value) => {
    window.localStorage.setItem(key, JSON.stringify(value));
    open('/');
    await board();
    expect(welcome(SANAKENNO)).toBeNull();
    // Pikakenno is still new to the player
    open('/pikakenno');
    await findWelcome(PIKAKENNO);
  });

  it('is not for a player who has begun a try of Pikakenno', async () => {
    const day = { date: '2027-01-08', found: [], tries: 1, most_words: 0 };
    window.localStorage.setItem('sanakenno_quick_2027-01-08', JSON.stringify(day));
    open('/pikakenno');
    await quickStart();
    expect(welcome(PIKAKENNO)).toBeNull();
  });

  it('starts the clock only from its button', async () => {
    open('/pikakenno');
    const dialog = await findWelcome(PIKAKENNO);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Aloita' }));
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    expect(welcome(PIKAKENNO)).toBeNull();

    window.localStorage.clear();
    open('/pikakenno');
    await findWelcome(PIKAKENNO);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(welcome(PIKAKENNO)).toBeNull();
    expect(await quickStart()).toBeInTheDocument();
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('spells the example out again after a break', async () => {
    open('/');
    const dialog = within(await findWelcome(SANAKENNO));
    const reward = dialog.getByText('+5 p');
    endAnimation(reward);
    act(() => vi.advanceTimersByTime(EXAMPLE_BREAK_MS - 500));
    expect(dialog.getByText('+5 p')).toBe(reward);
    act(() => vi.advanceTimersByTime(500));
    const again = dialog.getByText('+5 p');
    expect(again).not.toBe(reward);

    endAnimation(again);
    act(() => vi.advanceTimersByTime(EXAMPLE_BREAK_MS));
    expect(dialog.getByText('+5 p')).not.toBe(again);
  });

  it('opens the whole rules', async () => {
    open('/');
    await findWelcome(SANAKENNO);
    press('Kaikki ohjeet');
    expect(welcome(SANAKENNO)).toBeNull();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useUiStore.getState().showRules).toBe(true);
  });

  it('opens again from the full rules of each game', async () => {
    skipWelcome();
    open('/');
    await board();
    press('Peliohjeet');
    press('Säännöt lyhyesti');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(welcome(SANAKENNO)).not.toBeNull();
    press('Kaikki ohjeet');
    expect(welcome(SANAKENNO)).toBeNull();
    expect(useUiStore.getState().showRules).toBe(true);
    expect(seen('sanakenno')).toBe('"2026-01-01"');

    open('/pikakenno');
    await quickStart();
    press('Peliohjeet');
    const headings = within(screen.getByRole('dialog')).getAllByRole('heading', { level: 3 });
    expect(headings.slice(0, 4).map((h) => h.textContent)).toEqual([
      'Pelin säännöt',
      'Aika',
      'Pisteytys',
      'Päivän peli',
    ]);
    press('Säännöt lyhyesti');
    const dialog = await findWelcome(PIKAKENNO);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sulje' }));
    expect(welcome(PIKAKENNO)).toBeNull();
    expect(await quickStart()).toBeInTheDocument();
    expect(readAllQuickDays()).toEqual([]);
    expect(seen('pikakenno')).toBe('"2026-01-01"');
  });

  it('pauses a try that is on when it opens again, and does not start another', async () => {
    skipWelcome();
    open('/pikakenno');
    await quickStart();
    press('Aloita');
    await screen.findByRole('timer');
    act(() => void vi.advanceTimersByTime(5_000));
    press('Peliohjeet');
    press('Säännöt lyhyesti');
    const dialog = await findWelcome(PIKAKENNO);
    const time = useQuickGameStore.getState().remainingSeconds;
    act(() => void vi.advanceTimersByTime(20_000));
    expect(useQuickGameStore.getState().remainingSeconds).toBe(time);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sulje' }));
    expect(useQuickGameStore.getState()).toMatchObject({ phase: 'playing', day: { tries: 1 } });
    act(() => void vi.advanceTimersByTime(3_000));
    expect(useQuickGameStore.getState().remainingSeconds).toBeLessThan(time);
  });

  it('gives way to connecting a device', async () => {
    open(`/?connect=${'a'.repeat(32)}`);
    await board();
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    expect(welcome(SANAKENNO)).toBeNull();
  });

  it('does not follow the player to the other game', async () => {
    open('/');
    await findWelcome(SANAKENNO);
    window.localStorage.setItem('sanakenno_welcome_seen_pikakenno', '"2027-01-09"');
    window.history.pushState(null, '', '/pikakenno');
    fireEvent.popState(window);
    await quickStart();
    expect(welcome(PIKAKENNO)).toBeNull();
  });

  it('keeps the tip about Pikakenno for the next day', async () => {
    const tip = () => screen.queryByText('Kokeile uutta Pikakennoa!');
    open('/');
    await findWelcome(SANAKENNO);
    press('Pelaa');
    await vi.advanceTimersByTimeAsync(QUICK_TIP_DELAY_MS + 100);
    expect(tip()).toBeNull();

    vi.setSystemTime(new Date('2027-01-11T10:00:00Z'));
    open('/');
    await board();
    await vi.advanceTimersByTimeAsync(QUICK_TIP_DELAY_MS + 100);
    await waitFor(() => expect(tip()).toBeInTheDocument());
  });

  it('stays closed when the storage is full', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    open('/');
    await findWelcome(SANAKENNO);
    press('Pelaa');
    open('/');
    await board();
    expect(welcome(SANAKENNO)).toBeNull();
  });
});
