import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
import { PHONE_LANDSCAPE_QUERY } from '../../packages/web/src/features/gameplay/usePhoneLandscape.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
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

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => ({ unlocked: false, quick_game: true, themes_locked: false }),
  fetchQuickGame: async () => GAME,
  fetchPlayerSync: async () => null,
  postSyncQuickDay: async (_token: string, day: QuickDay) => day,
}));

const SLOW = { timeout: 4000 };
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('Pikakenno on a phone on its side (Spec 128)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    skipWelcome();
  });
  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('goes on when the phone is turned, and covers the letters on its side too', async () => {
    let isLandscape = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return query === PHONE_LANDSCAPE_QUERY && isLandscape;
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }));
    const turn = (landscape: boolean) =>
      act(() => {
        isLandscape = landscape;
        listeners.forEach((listener) => listener());
      });
    window.history.replaceState(null, '', '/pikakenno');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Aloita' }, SLOW));
    await screen.findByRole('timer', undefined, SLOW);
    pass(10_000);
    for (const key of 'aik') fireEvent.keyDown(window, { key });

    turn(true);
    expect(screen.getByTestId('landscape-board')).toBeInTheDocument();
    expect(screen.getByTestId('comb-keys')).toBeInTheDocument();
    expect(screen.queryByText('Tauko')).toBeNull();
    pass(10_000);
    expect(screen.getByRole('timer').textContent).toMatch(/^0:(40|39)$/);
    act(() => useUiStore.getState().setShowRules(true));
    expect(screen.getByText('Tauko')).toBeInTheDocument();
    expect(screen.getByTestId('play-area')).not.toBeVisible();
    expect(screen.getByTestId('word-input')).not.toBeVisible();
    act(() => useUiStore.getState().setShowRules(false));

    turn(false);
    for (const key of ['a', 'Enter']) fireEvent.keyDown(window, { key });
    expect(useQuickGameStore.getState().found).toEqual(['aika']);
  });
});
