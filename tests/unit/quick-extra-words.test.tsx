import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, type DailyQuickGame, type QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
import {
  countFoundBonusWords,
  readFoundBonusWords,
  saveFoundBonusWords,
} from '../../packages/web/src/features/bonus-words/bonus-storage.js';
import { useBonusWordsStore } from '../../packages/web/src/features/bonus-words/useBonusWordsStore.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { skipWelcome } from '../skip-welcome.js';

const GAME: DailyQuickGame = {
  number: 12,
  date: '2027-01-10',
  center: 'a',
  letters: ['a', 'i', 'k', 'l', 's'],
  words: ['aika', 'kala', 'lasi'],
  custom_words: [],
  max_score: 3,
};
const TODAY = { game: 'pikakenno' as const, number: 12 };
const server = vi.hoisted(() => ({
  unlocked: true,
  hashes: [] as string[],
  fetchBonusWords: vi.fn(),
  postSyncExtraWords: vi.fn(),
}));

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => ({ unlocked: server.unlocked, quick_game: true }),
  fetchBonusWords: server.fetchBonusWords,
  fetchQuickGame: async () => GAME,
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  fetchPlayerSync: async () => null,
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncExtraWords: server.postSyncExtraWords,
}));

const SLOW = { timeout: 4000 };
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Type a word and let its hash be computed, which takes real time but none of the clock's. */
const type = (word: string) =>
  act(async () => {
    for (const key of [...word, 'Enter']) fireEvent.keyDown(window, { key });
    await hashWord(word);
    await hashWord(word);
  });
const press = async (button: string) => {
  fireEvent.click(await screen.findByRole('button', { name: button }, SLOW));
  await screen.findByRole('timer', undefined, SLOW);
};
const open = async (button: string) => {
  window.history.replaceState(null, '', '/pikakenno');
  render(<App />);
  await press(button);
  if (server.unlocked) {
    await waitFor(() => expect(useBonusWordsStore.getState().hashes.size).toBe(3));
  }
};
const close = () => {
  cleanup();
  queryClient.clear();
};
const inlineBonusWords = () =>
  [...(document.querySelectorAll('[data-bonus="true"]') ?? [])].map((el) => el.textContent);
const day = () =>
  JSON.parse(window.localStorage.getItem('sanakenno_quick_2027-01-10')!) as QuickDay;

describe('Extra words in Pikakenno (Spec 113)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    skipWelcome();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token');
    useAuthStore.setState({ playerId: 1, isLoggedIn: true });
    useBonusWordsStore.getState().clear();
    server.unlocked = true;
    server.hashes = await Promise.all(['alas', 'sakila', 'silkka'].map(hashWord));
    server.fetchBonusWords
      .mockReset()
      .mockImplementation(async (n: number) => ({ puzzle_number: n, word_hashes: server.hashes }));
    server.postSyncExtraWords.mockReset().mockResolvedValue({ puzzles: [] });
  });
  afterEach(() => {
    close();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  it('gives points of their own in toast, merges inline with n/N, and hides until reveal', async () => {
    await open('Aloita');
    expect(server.fetchBonusWords).toHaveBeenCalledWith(12, 'pikakenno');
    await type('aika');
    const before = useQuickGameStore.getState();
    const seconds = before.remainingSeconds;

    await type('alas');
    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByText('Lisäsana, ei lisäaikaa')).toBeInTheDocument();
    expect(inlineBonusWords()).toEqual(['alas']);
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 1/3');
    await type('sakila');
    // 6 for the letters and 7 for having every one of them
    expect(screen.getByText('+13')).toBeInTheDocument();
    expect(inlineBonusWords()).toEqual(['sakila', 'alas']);
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 2/3');
    await type('alas');
    expect(screen.getByText('Löysit jo tämän!')).toBeInTheDocument();
    const foundSection = screen.getByTestId('found-words');
    expect(foundSection.textContent).not.toContain('Harjoitus, ei tallenneta');
    expect(foundSection.querySelector('[data-refound="true"]')?.textContent).toBe('alas');
    await type('kaika');
    expect(screen.getByText('Ei sanakirjassa')).toBeInTheDocument();

    const after = useQuickGameStore.getState();
    expect(after.remainingSeconds).toBeLessThanOrEqual(seconds);
    expect(after).toMatchObject({ score: 1, found: ['aika'] });

    await pass(66_000);
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    expect(day()).toMatchObject({ found: ['aika'], score: 1, elapsed_ms: 65_000 });
    expect(day()).not.toHaveProperty('extra_words');
    expect(inlineBonusWords()).toEqual([]); // They would help in the next try
    expect(screen.queryByTestId('quick-result-extra-count')).toBeNull();
    act(() => useQuickGameStore.getState().reveal());
    expect(screen.getByTestId('quick-result-extra-count')).toHaveTextContent('Lisäsanat 2/3');
    expect(inlineBonusWords()).toEqual(['alas', 'sakila']);
  });

  it('keeps and sends the words of the day, apart from those of Sanakenno', async () => {
    saveFoundBonusWords({ game: 'sanakenno', number: 12 }, ['sana', 'sanat', 'sanan']);
    await open('Aloita');
    await waitFor(() => expect(server.postSyncExtraWords).toHaveBeenCalled());
    server.postSyncExtraWords.mockClear();
    await type('alas');
    expect(countFoundBonusWords('sanakenno')).toBe(3);
    expect(countFoundBonusWords('pikakenno')).toBe(1);
    await pass(2_000);
    expect(server.postSyncExtraWords.mock.calls).toEqual([
      ['token', { puzzles: [{ game: 'pikakenno', puzzle_number: 12, words: ['alas'] }] }, true],
    ]);

    close();
    await open('Jatka');
    await waitFor(() => expect(inlineBonusWords()).toEqual(['alas']));
    act(() => clearAllLocalProgress());
    expect(countFoundBonusWords('pikakenno')).toBe(0);
  });

  it('announces a tier and shows the Lisäsanat summary card in QuickStatsModal', async () => {
    saveFoundBonusWords({ game: 'pikakenno', number: 11 }, ['eka', 'toka']);
    await open('Aloita');
    await type('alas');
    expect(screen.getByTestId('announcement-title')).toHaveTextContent('Pikalöytäjä');
    expect(screen.getByTestId('announcement-tier-pill')).toHaveTextContent('Pronssi');

    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Kaikki pelit' }));
    const extraCard = document.querySelector('[data-stats-section="extra-words"]');
    expect(extraCard).not.toBeNull();
    expect(extraCard).toHaveTextContent('Lisäsanoja löydetty');
    expect(extraCard).toHaveTextContent('3');
    expect(extraCard).toHaveTextContent('Päivissä löydetty');
    expect(extraCard).toHaveTextContent('2');

    fireEvent.click(await screen.findByRole('tab', { name: 'Saavutukset' }));
    expect(screen.getByTestId('achievement-card-quick_extra_words')).toHaveTextContent('3 / 15');
  });

  it('shows the points of a replay but saves, sends and counts nothing', async () => {
    await open('Aloita');
    await type('alas');
    await pass(61_000);
    act(() => useQuickGameStore.getState().reveal());
    await press('Pelaa harjoitukseksi');
    server.postSyncExtraWords.mockClear();
    expect(inlineBonusWords()).toEqual([]);

    await type('alas');
    await type('silkka');
    expect(screen.getByTestId('found-words').textContent).toContain('Harjoitus, ei tallenneta');
    expect(inlineBonusWords()).toEqual(['silkka', 'alas']);
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 2/3');
    await type('silkka');
    expect(screen.getByText('Löysit jo tämän!')).toBeInTheDocument();
    expect(
      screen.getByTestId('found-words').querySelector('[data-refound="true"]')?.textContent,
    ).toBe('silkka');
    await pass(61_000);
    expect(screen.getByText('Harjoitus: Aika loppui!')).toBeInTheDocument();
    expect(screen.getByTestId('quick-result').textContent).toContain('Harjoitus, ei tallenneta');
    expect(inlineBonusWords()).toEqual(['alas', 'silkka']);
    expect(readFoundBonusWords(TODAY)).toEqual(['alas']);
    expect(server.postSyncExtraWords).not.toHaveBeenCalled();

    // The next replay starts from nothing, and the day still has its own
    await press('Pelaa harjoitukseksi');
    expect(inlineBonusWords()).toEqual([]);
    close();
    window.history.replaceState(null, '', '/pikakenno');
    render(<App />);
    await screen.findByText('Aika loppui!', undefined, SLOW);
    await waitFor(() => expect(inlineBonusWords()).toEqual(['alas']));
  });

  it('takes a word once when Enter is pressed twice', async () => {
    await open('Aloita');
    await act(async () => {
      for (const key of [...'alas', 'Enter', 'Enter']) fireEvent.keyDown(window, { key });
      await hashWord('alas');
      await hashWord('alas');
    });
    expect(readFoundBonusWords(TODAY)).toEqual(['alas']);
    expect(screen.getByText('Lisäsana, ei lisäaikaa')).toBeInTheDocument();
    expect(screen.queryByText('Löysit jo tämän!')).toBeNull();
  });

  it('does not take a word whose check ends after the time has run out or in the next try', async () => {
    await open('Aloita');
    const store = useQuickGameStore.getState;
    await act(async () => {
      useQuickGameStore.setState({ typed: 'alas' });
      store().submit();
      store().finish();
      await hashWord('alas');
      await hashWord('alas');
    });
    expect(readFoundBonusWords(TODAY)).toEqual([]);

    close();
    window.localStorage.clear();
    skipWelcome();
    await open('Aloita');
    await act(async () => {
      useQuickGameStore.setState({ typed: 'alas' });
      store().submit();
      store().finish();
      store().start();
      await hashWord('alas');
      await hashWord('alas');
    });
    expect(store()).toMatchObject({ phase: 'playing', isReplay: false, replayExtraWords: [] });
    expect(readFoundBonusWords(TODAY)).toEqual([]);
  });

  it('answers a player without the feature as for any unknown word', async () => {
    server.unlocked = false;
    saveFoundBonusWords(TODAY, ['sakila']);
    await open('Aloita');
    await type('alas');
    expect(screen.getByText('Ei sanakirjassa')).toBeInTheDocument();
    expect(inlineBonusWords()).toEqual([]);
    expect(screen.queryByTestId('toggle-extra-words')).toBeNull();
    expect(readFoundBonusWords(TODAY)).toEqual(['sakila']);
    expect(server.fetchBonusWords).not.toHaveBeenCalled();
    expect(server.postSyncExtraWords).not.toHaveBeenCalled();
  });

  it('shows the collapsible Lisäsanat rules card only for supporters', async () => {
    await open('Aloita');
    fireEvent.click(screen.getByRole('button', { name: 'Peliohjeet' }));
    const section = (await screen.findByText('Lisäsanat', { selector: 'h3' })).closest('details');
    expect(section).not.toBeNull();
    expect(section!.open).toBe(false);
    fireEvent.click(screen.getByText('Lisäsanat', { selector: 'h3' }));
    expect(section!.open).toBe(true);
    expect(section).toHaveTextContent('eivätkä ne anna lisäaikaa');
    expect(section).toHaveTextContent('Harjoituspelien lisäsanoja ei tallenneta.');
    close();

    server.unlocked = false;
    await open('Jatka');
    fireEvent.click(screen.getByRole('button', { name: 'Peliohjeet' }));
    await screen.findByRole('heading', { name: 'Pikakennon ohjeet' });
    expect(screen.queryByText('Lisäsanat', { selector: 'h3' })).toBeNull();
  });
});
