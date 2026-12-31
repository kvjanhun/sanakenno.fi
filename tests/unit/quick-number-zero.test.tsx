import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { skipWelcome } from '../skip-welcome.js';

const GAME: DailyQuickGame = {
  number: 0,
  date: '2026-12-31',
  center: 'a',
  letters: ['a', 'i', 'k', 'l', 's'],
  words: ['aika', 'kala', 'lasi', 'sakila'],
  custom_words: [],
  max_score: 16,
};

const postSyncQuickDay = vi.hoisted(() => vi.fn());
vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => ({ unlocked: true, quick_game: true, themes_locked: false }),
  fetchQuickGame: async () => GAME,
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  fetchPlayerSync: async () => null,
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncQuickDay,
}));

const SLOW = { timeout: 4000 };
const type = (word: string) => {
  for (const key of [...word, 'Enter']) fireEvent.keyDown(window, { key });
};
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const press = async (button: string) => {
  fireEvent.click(await screen.findByRole('button', { name: button }, SLOW));
  await screen.findByRole('timer', undefined, SLOW);
};

const timeOut = async () => {
  pass(90_000);
  while (useQuickGameStore.getState().phase === 'playing') pass(60_000);
  await screen.findByText(/Aika loppui!/);
};

describe('Pikakenno #0 (Spec 126)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-31T10:00:00Z'));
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
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('shows its number in the top bar, the shared text and the archive', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    );
    await press('Aloita');
    expect(within(screen.getByRole('banner')).getByText('0')).toBeInTheDocument();
    type('sakila');
    await timeOut();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Jaa päivän/ })));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^Pikakenno #0\n/));

    fireEvent.click(screen.getByRole('button', { name: 'Arkisto' }));
    const archive = within(await screen.findByRole('dialog'));
    expect(archive.getByText('Pelattu 1 / 1')).toBeInTheDocument();
    fireEvent.click(archive.getByTestId('archive-entry-0'));
    expect(archive.getByText('Pikakenno #0')).toBeInTheDocument();
  });
});
