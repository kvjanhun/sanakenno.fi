import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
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
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  fetchPlayerSync: async () => null,
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncQuickDay: async (_token: string, day: QuickDay) => day,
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
const card = (id: string) => screen.queryByTestId(`achievement-card-quick_${id}`);
const openAchievements = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
  fireEvent.click(await screen.findByRole('tab', { name: 'Saavutukset' }));
};
const banner = () => screen.queryByTestId('announcement-title');

describe('Achievements of Pikakenno (Spec 112)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    skipWelcome();
    window.history.replaceState(null, '', '/pikakenno');
    render(<App />);
  });
  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  it('lists the achievements before the first game', async () => {
    await screen.findByRole('button', { name: 'Aloita' }, SLOW);
    await openAchievements();
    expect(within(card('full')!).getByText('0 / 1')).toBeInTheDocument();
    expect(within(card('streak')!).getByText('0 / 7')).toBeInTheDocument();
    expect(screen.queryByText(/Ei vielä tilastoja/)).toBeNull();
  });

  it('announces a new tier once when a run ends', async () => {
    await press('Aloita');
    GAME.words.slice(1).forEach(type);
    expect(banner()).toBeNull();
    type('aika');
    expect(await screen.findByText('Kaikki sanat löydetty!')).toBeInTheDocument();
    expect(banner()).toHaveTextContent('Putipuhdas');
    expect(screen.getByTestId('announcement-subtitle')).toHaveTextContent(
      /^Uusi saavutus 1 kerta$/,
    );
    expect(useUiStore.getState().announcementQueue).toEqual([]);
    pass(5_000);
    expect(banner()).toBeNull();

    await openAchievements();
    expect(within(card('full')!).getByText('1 / 3')).toBeInTheDocument();
    expect(within(card('words')!).getByText('4 / 50')).toBeInTheDocument();
    expect(card('extra_words')).toBeNull();
    expect(screen.queryByTestId('achievement-card-streak')).toBeNull();
  });

  it('neither announces nor counts a run after the reveal', async () => {
    await press('Aloita');
    type('kala');
    pass(66_000);
    expect(await screen.findByText('Aika loppui!')).toBeInTheDocument();
    act(() => useQuickGameStore.getState().reveal());
    await press('Pelaa harjoitukseksi');
    GAME.words.forEach(type);
    expect(await screen.findByText('Harjoitus: Kaikki sanat löydetty!')).toBeInTheDocument();
    expect(banner()).toBeNull();
    await openAchievements();
    expect(within(card('full')!).getByText('0 / 1')).toBeInTheDocument();
    expect(within(card('words')!).getByText('1 / 50')).toBeInTheDocument();
  });

  it('announces the tries when a new one begins', async () => {
    await press('Aloita');
    pass(61_000);
    const day = JSON.parse(window.localStorage.getItem(DAY_KEY)!) as QuickDay;
    window.localStorage.setItem(DAY_KEY, JSON.stringify({ ...day, tries: 1 }));
    for (const date of ['2027-01-07', '2027-01-08', '2027-01-09']) {
      const earlier = { ...day, date, played_on: date, tries: 1 };
      window.localStorage.setItem(`sanakenno_quick_${date}`, JSON.stringify(earlier));
    }
    await press('Yritä uudestaan');
    expect(banner()).toHaveTextContent('Sisupussi');
  });
});
