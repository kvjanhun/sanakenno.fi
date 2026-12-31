import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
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

const postSyncQuickDay = vi.hoisted(() => vi.fn());
vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => ({ unlocked: false, quick_game: true, themes_locked: false }),
  fetchQuickGame: async () => GAME,
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  fetchPlayerSync: async () => null,
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncQuickDay,
}));

const SLOW = { timeout: 4000 };
const DAY_KEY = 'sanakenno_quick_2027-01-10';
const type = (word: string) => {
  for (const key of [...word, 'Enter']) fireEvent.keyDown(window, { key });
};
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const press = async (button: string) => {
  fireEvent.click(await screen.findByRole('button', { name: button }, SLOW));
  await screen.findByRole('timer', undefined, SLOW);
};
const stored = () => JSON.parse(window.localStorage.getItem(DAY_KEY) ?? 'null') as QuickDay | null;
const play = async (button: string, ...words: string[]) => {
  await press(button);
  words.forEach(type);
};

describe('Ending Pikakenno from the pause (Spec 127)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    skipWelcome();
    postSyncQuickDay.mockReset().mockImplementation(async (_token: string, day: QuickDay) => day);
    window.history.replaceState(null, '', '/pikakenno');
    render(<App />);
  });
  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  const RUN_KEY = 'sanakenno_quick_run_2027-01-10';
  const askToEnd = (button: HTMLElement) => {
    fireEvent.click(button);
    return within(screen.getByRole('alertdialog'));
  };
  const cover = () => within(screen.getByText('Tauko').parentElement!.parentElement!);
  const reload = () => {
    cleanup();
    queryClient.clear();
    render(<App />);
  };

  it('keeps the pause while the press that brings the player back lasts', async () => {
    await play('Aloita', 'kala');
    pass(10_000);
    act(() => void window.dispatchEvent(new Event('blur')));
    const button = cover().getByRole('button', { name: 'Lopeta peli' });
    const before = useQuickGameStore.getState().elapsedMs;
    act(() => void window.dispatchEvent(new Event('focus')));
    fireEvent.pointerDown(button);
    pass(1_000);
    fireEvent.pointerUp(button);
    const dialog = askToEnd(button);
    pass(1_000);
    expect(useQuickGameStore.getState().elapsedMs).toBe(before);
    fireEvent.click(dialog.getByRole('button', { name: 'Takaisin' }));
    expect(screen.queryByText('Tauko')).toBeNull();
    pass(1_000);
    expect(useQuickGameStore.getState().elapsedMs).toBeGreaterThan(before);

    act(() => void window.dispatchEvent(new Event('blur')));
    const again = askToEnd(cover().getByRole('button', { name: 'Lopeta peli' }));
    fireEvent.click(again.getByRole('button', { name: 'Lopeta peli' }));
    expect(screen.getByText('Peli päättyi!')).toBeInTheDocument();
    expect(stored()).toMatchObject({ tries: 1, found: ['kala'] });
  });

  it('goes on after a return with two fingers', async () => {
    await play('Aloita');
    act(() => void window.dispatchEvent(new Event('blur')));
    act(() => void window.dispatchEvent(new Event('focus')));
    fireEvent.pointerDown(window);
    fireEvent.pointerDown(window);
    pass(500);
    expect(screen.getByText('Tauko')).toBeInTheDocument();
    fireEvent.pointerUp(window);
    fireEvent.pointerUp(window);
    pass(200);
    expect(screen.queryByText('Tauko')).toBeNull();
  });

  it('ends an unfinished try without continuing it', async () => {
    await play('Aloita', 'kala');
    pass(10_000);
    reload();
    const button = await screen.findByRole('button', { name: 'Lopeta peli' }, SLOW);
    fireEvent.click(askToEnd(button).getByRole('button', { name: 'Lopeta peli' }));
    expect(screen.getByText('Peli päättyi!')).toBeInTheDocument();
    expect(stored()).toMatchObject({ tries: 1, found: ['kala'], revealed_at: null });
    expect(stored()!.finished_at).not.toBeNull();
    expect(stored()!.elapsed_ms).toBeGreaterThan(9_000);
    expect(window.localStorage.getItem(RUN_KEY)).toBeNull();
  });

  it('uses no new try when another tab has ended the unfinished one', async () => {
    expect(await screen.findByRole('button', { name: 'Aloita' }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lopeta peli' })).toBeNull();
    await play('Aloita', 'kala');
    pass(10_000);
    reload();
    const button = await screen.findByRole('button', { name: 'Lopeta peli' }, SLOW);
    const dialog = askToEnd(button);
    const ended = { ...stored()!, found: ['kala'], score: 1, elapsed_ms: 20_000, finished_at: 5 };
    window.localStorage.setItem(DAY_KEY, JSON.stringify(ended));
    expect(window.localStorage.getItem(RUN_KEY)).not.toBeNull();
    window.localStorage.removeItem(RUN_KEY);
    fireEvent.click(dialog.getByRole('button', { name: 'Lopeta peli' }));
    expect(stored()).toEqual(ended);
    expect(screen.getByTestId('quick-day-figures')).toHaveTextContent('1/3yritystä');
  });
});
