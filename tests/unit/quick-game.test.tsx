import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, PuzzleResponse, QuickDay } from '@sanakenno/shared';
import { App, queryClient as queryCache } from '../../packages/web/src/App.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { PHONE_LANDSCAPE_QUERY } from '../../packages/web/src/features/gameplay/usePhoneLandscape.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';

const GAME: DailyQuickGame = {
  number: 12,
  date: '2027-01-10',
  center: 'a',
  letters: ['a', 'i', 'k', 'l', 's'],
  words: ['aika', 'kala', 'lasi', 'sakila'],
  custom_words: ['sakila'],
  max_score: 16,
};
const server = vi.hoisted(() => ({
  open: true as boolean | null,
  unlocked: false,
  puzzle: null as PuzzleResponse | null,
  telemetry: vi.fn(),
}));
const fetchQuickGame = vi.hoisted(() => vi.fn());
const postSyncQuickDay = vi.hoisted(() => vi.fn());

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
  fetchSupporterStatus: async () => {
    if (server.open === null) throw new Error('offline');
    return { unlocked: server.unlocked, quick_game: server.open, themes_locked: false };
  },
  fetchBonusWords: async () => ({ puzzle_number: 1, word_hashes: [] }),
  fetchQuickGame,
  fetchPlayerSync: async () => null,
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postSyncQuickDay,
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

const reveal = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Paljasta vastaukset' }));
  const dialog = within(screen.getByRole('alertdialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Paljasta vastaukset' }));
};
const stored = () =>
  JSON.parse(
    window.localStorage.getItem('sanakenno_quick_2027-01-10') ?? 'null',
  ) as QuickDay | null;
const open = (path: string) => {
  window.history.replaceState(null, '', path);
  return render(<App />);
};

describe('Pikakenno (Spec 108)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    server.open = true;
    server.unlocked = false;
    server.puzzle = null;
    server.telemetry.mockClear();
    fetchQuickGame.mockReset().mockResolvedValue(GAME);
    postSyncQuickDay.mockReset().mockImplementation(async (_token: string, day: QuickDay) => day);
  });
  afterEach(() => {
    cleanup();
    queryCache.clear();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
  });

  it('opens also when the server has never told what is open', async () => {
    server.open = null;
    open('/pikakenno');
    expect(await screen.findByRole('button', { name: 'Aloita' }, SLOW)).toBeInTheDocument();
  });

  it('adds points and time for words, and ends with the missed words when time runs out', async () => {
    open('/pikakenno');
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
    expect(screen.getByTestId('quick-score')).toHaveTextContent('14 p.');

    type('aika');
    expect(screen.getByText('Löysit jo tämän!')).toBeInTheDocument();
    type('kissa');
    expect(screen.getByText('Ei sanakirjassa')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kaikki' })).toBeNull();

    pass(61_000);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Jäi löytämättä' })).toBeNull();
    reveal();
    const missed = within(screen.getByRole('region', { name: 'Jäi löytämättä' }));
    expect(missed.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['kala', 'lasi']);
    expect(stored()).toMatchObject({
      number: 12,
      found: ['aika', 'sakila'],
      score: 14,
      elapsed_ms: 80_000,
      played_on: '2027-01-10',
    });
    expect(stored()!.finished_at).toBeGreaterThan(0);

    cleanup();
    queryCache.clear();
    open('/pikakenno');
    expect(await screen.findByText('Aika loppui!', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByTestId('quick-score')).toHaveTextContent('14 p.');
    expect(screen.queryByRole('button', { name: 'Aloita' })).toBeNull();
  });

  it('has the color of the time left, and gives it up when the view closes (Spec 111)', async () => {
    const root = document.documentElement;
    const shares = () =>
      ['--time-green', '--time-red'].map((name) => parseFloat(root.style.getPropertyValue(name)));
    open('/pikakenno');
    await screen.findByRole('button', { name: 'Aloita' }, SLOW);
    expect(shares()).toEqual([100, 0]);
    await startGame('Aloita');
    pass(45_200);
    expect(shares()[0]).toBe(0);
    expect(shares()[1]).toBeGreaterThanOrEqual(50);
    type('sakila'); // 15 seconds more
    pass(200);
    expect(shares()[1]).toBeLessThan(10);
    pass(61_000);
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    expect(shares()).toEqual([0, 100]);

    cleanup();
    expect(root).not.toHaveAttribute('data-time-color');
  });

  it('continues an unfinished try after a reload with the time that was left', async () => {
    open('/pikakenno');
    await startGame('Aloita');
    pass(30_000);
    type('aika');
    cleanup();
    queryCache.clear();
    pass(600_000);

    open('/pikakenno');
    expect(await screen.findByText('Pelisi jäi kesken.', undefined, SLOW)).toBeInTheDocument();
    await startGame('Jatka');
    expect(clock()).toMatch(/^0:(35|34)$/);
    expect(screen.getByTestId('quick-score')).toHaveTextContent('1 p.');
  });

  it.each([
    ['the page is hidden', 'hidden'],
    ['another window is active', 'blur'],
    ['a modal is open', 'modal'],
  ])('stops the clock and covers the letters while %s', async (_, reason) => {
    open('/pikakenno');
    await startGame('Aloita');
    pass(10_000);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(reason === 'hidden');
    act(() => {
      if (reason === 'hidden') document.dispatchEvent(new Event('visibilitychange'));
      if (reason === 'blur') window.dispatchEvent(new Event('blur'));
      if (reason === 'modal') useUiStore.getState().setShowRules(true);
    });
    expect(screen.getByText('Tauko')).toBeInTheDocument();
    expect(screen.getByTestId('play-area')).not.toBeVisible();
    pass(120_000);
    type('aika');
    hidden.mockReturnValue(false);
    act(() => {
      if (reason === 'hidden') document.dispatchEvent(new Event('visibilitychange'));
      if (reason === 'blur') window.dispatchEvent(new Event('focus'));
      if (reason === 'modal') useUiStore.getState().setShowRules(false);
    });
    pass(200);
    expect(screen.queryByText('Tauko')).toBeNull();
    expect(clock()).toMatch(/^0:(50|49)$/);
    expect(useQuickGameStore.getState().found).toEqual([]);
    hidden.mockRestore();
  });

  it('does not write a try back after the progress is deleted in the settings', async () => {
    open('/pikakenno');
    await startGame('Aloita');
    pass(5_000);
    act(() => useUiStore.getState().setShowSettings(true));
    act(() => clearAllLocalProgress());
    act(() => useUiStore.getState().setShowSettings(false));
    pass(3_000);
    expect(screen.getByRole('button', { name: 'Aloita' })).toBeInTheDocument();
    expect(stored()).toBeNull();

    await startGame('Aloita');
    act(() => clearAllLocalProgress());
    cleanup();
    expect(stored()).toBeNull();
  });

  it('keeps a game and its result on screen past midnight', async () => {
    vi.setSystemTime(new Date('2027-01-10T21:59:40Z'));
    open('/pikakenno');
    await startGame('Aloita');
    fetchQuickGame.mockResolvedValue({ ...GAME, number: 13, date: '2027-01-11' });
    pass(30_000);
    await waitFor(() => expect(fetchQuickGame).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    pass(31_000);
    expect(screen.getByText('Aika loppui!')).toBeInTheDocument();
    expect(stored()).toMatchObject({ number: 12, played_on: '2027-01-10' });
    fireEvent.click(await screen.findByRole('button', { name: 'Avaa uusi Pikakenno' }, SLOW));
    expect(screen.getByRole('button', { name: 'Aloita' })).toBeInTheDocument();
    expect(useQuickGameStore.getState().game?.number).toBe(13);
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
    open('/pikakenno');
    await startGame('Aloita');
    pass(10_000);
    for (const key of 'aik') fireEvent.keyDown(window, { key });

    turn(true);
    expect(screen.getByTestId('landscape-board')).toBeInTheDocument();
    expect(screen.queryByText('Tauko')).toBeNull();
    pass(10_000);
    expect(clock()).toMatch(/^0:(40|39)$/);
    act(() => useUiStore.getState().setShowRules(true));
    expect(screen.getByText('Tauko')).toBeInTheDocument();
    expect(screen.getByTestId('play-area')).not.toBeVisible();
    expect(screen.getByTestId('word-input')).not.toBeVisible();
    act(() => useUiStore.getState().setShowRules(false));

    turn(false);
    type('a');
    expect(useQuickGameStore.getState().found).toEqual(['aika']);
    vi.unstubAllGlobals();
  });

  it('releases a letter that is held down when the time runs out', async () => {
    open('/pikakenno');
    await startGame('Aloita');
    fireEvent.pointerDown(screen.getByTestId('hex-cell-k'), { button: 0 });
    expect(useUiStore.getState().pressedHexIndex).not.toBeNull();
    pass(61_000);
    expect(useUiStore.getState().pressedHexIndex).toBeNull();
  });

  it('has its keys in the comb whatever the layout of Sanakenno is', async () => {
    open('/pikakenno');
    await startGame('Aloita');
    const typed = () => useQuickGameStore.getState().typed;
    const key = (name: string) => screen.getByRole('button', { name });
    const press = (target: HTMLElement) => fireEvent.pointerDown(target, { button: 0 });
    const spell = (word: string) => {
      for (const letter of word) press(screen.getByTestId(`hex-cell-${letter}`));
    };
    for (const layout of ['below', 'side', 'word'] as const) {
      act(() => useDisplaySettingsStore.setState({ controlLayout: layout }));
      const keys = within(screen.getByTestId('comb-keys'))
        .getAllByRole('button')
        .filter((button) => button.tagName === 'BUTTON');
      expect(keys).toHaveLength(3);
      expect(screen.queryByRole('button', { name: 'Jaa' })).toBeNull();

      spell('kala');
      press(key('Poista'));
      expect(typed()).toBe('kal');
      fireEvent.pointerUp(key('Poista'));
      fireEvent.click(key('Poista')); // The click that follows the press
      expect(typed()).toBe('kal');
      fireEvent.click(key('Poista')); // From the keyboard
      expect(typed()).toBe('ka');
      press(key('Poista'));
      pass(500);
      expect(typed()).toBe('');

      const spins = screen.getByTestId('outer-hex-group');
      press(key('Sekoita'));
      expect(screen.getByTestId('outer-hex-group')).not.toBe(spins);
      // A turn would put four cells where there are none
      expect(screen.getByTestId('outer-hex-group').style.animation).toContain('spread');
      expect(screen.getByTestId('outer-hex-group').innerHTML).not.toContain('spin');
    }
    spell('aika');
    press(key('OK'));
    expect(useQuickGameStore.getState().found).toEqual(['aika']);
    act(() => useDisplaySettingsStore.setState({ controlLayout: 'below' }));
  });

  it('mirrors the keys in the comb for the left hand', async () => {
    open('/pikakenno');
    await startGame('Aloita');
    const left = (name: string) => parseFloat(screen.getByRole('button', { name }).style.left);
    expect(left('Sekoita')).toBeLessThan(left('Poista'));
    expect(left('Poista')).toBeLessThan(left('OK'));
    act(() => useDisplaySettingsStore.setState({ leftHanded: true }));
    expect(left('OK')).toBeLessThan(left('Poista'));
    expect(left('Poista')).toBeLessThan(left('Sekoita'));
    act(() => useDisplaySettingsStore.setState({ leftHanded: false }));
  });

  it('moves between the games from the top bars, and leaves the daily board alone', async () => {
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
    open('/');
    await screen.findByTestId('hex-cell-o', undefined, SLOW);
    pass(1_500);
    expect(screen.getByText('Kokeile uutta Pikakennoa!')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 's' });
    fireEvent.keyDown(window, { key: 'Escape' });
    // Only the tip closes, and the typed letters stay
    expect(screen.queryByText('Kokeile uutta Pikakennoa!')).toBeNull();
    expect(useGameStore.getState().currentWord).toBe('s');
    fireEvent.keyDown(window, { key: 'Escape' });
    type('sana');
    await waitFor(() => expect(useGameStore.getState().foundWords.size).toBe(1));
    // Less than the interval between the timer's own saves
    pass(9_000);
    const board = () =>
      JSON.parse(window.localStorage.getItem('sanakenno_state_9')!) as { elapsedMs: number };
    expect(board().elapsedMs).toBeLessThan(5_000);

    fireEvent.click(screen.getByRole('link', { name: 'Pikakenno' }));
    expect(window.location.pathname).toBe('/pikakenno');
    await startGame('Aloita');
    expect(document.title).toBe('Pikakenno');
    expect(board().elapsedMs).toBeGreaterThanOrEqual(9_000);
    const allStorage = () =>
      JSON.stringify(
        Object.entries(window.localStorage).filter(([key]) => !key.startsWith('sanakenno_quick_')),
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

    fireEvent.click(screen.getByRole('link', { name: 'Sanakenno' }));
    expect(window.location.pathname).toBe('/');
    expect(document.title).toBe('Sanakenno');
    expect(await screen.findByTestId('hex-cell-o', undefined, SLOW)).toBeInTheDocument();
  });

  it('has no archive without the supporter features', async () => {
    open('/pikakenno');
    await screen.findByRole('button', { name: 'Aloita' }, SLOW);
    expect(screen.queryByRole('button', { name: 'Arkisto' })).toBeNull();
    act(() => useUiStore.getState().setShowArchive(true));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useUiStore.getState().setShowArchive(false));
    act(() => useUiStore.getState().setShowRules(true));
    expect(await screen.findByRole('dialog')).not.toHaveTextContent(/arkisto/i);
    act(() => useUiStore.getState().setShowRules(false));
    // Sanakenno keeps its own
    fireEvent.click(screen.getByRole('link', { name: 'Sanakenno' }));
    expect(await screen.findByRole('button', { name: 'Arkisto' })).toBeInTheDocument();
  });

  it('opens earlier days from the archive without showing their letters', async () => {
    server.unlocked = true;
    const earlier = { ...GAME, number: 10, date: '2027-01-08' };
    fetchQuickGame.mockImplementation(async (date: string | null) => (date ? earlier : GAME));
    const played = {
      date: '2027-01-09',
      number: 11,
      found: ['aika', 'sakila'],
      score: 14,
      max_score: 16,
      word_count: 4,
      elapsed_ms: 80_000,
      played_on: '2027-01-10',
      finished_at: 1,
      tries: 2,
      revealed_at: null,
      most_words: 0,
      most_pangrams: 0,
      longest_ms: 80_000,
    };
    window.localStorage.setItem('sanakenno_quick_2027-01-09', JSON.stringify(played));
    open('/pikakenno');
    await screen.findByRole('button', { name: 'Aloita' }, SLOW);

    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    const stats = within(await screen.findByRole('dialog'));
    // Played a day late, so it is a game but not a streak
    expect(stats.getByText('1:20')).toBeInTheDocument();
    expect(stats.getByText('88 %')).toBeInTheDocument();
    expect(stats.getByText('sakila')).toBeInTheDocument();
    fireEvent.click(stats.getByRole('tab', { name: 'Tänään' }));
    expect(stats.getByText(/Ei vielä tuloksia tältä päivältä/)).toBeInTheDocument();
    act(() => useUiStore.getState().setShowStats(false));

    fireEvent.click(screen.getByRole('button', { name: 'Arkisto' }));
    const archive = within(await screen.findByRole('dialog'));
    expect(archive.getByText('Pelattu 1 / 13')).toBeInTheDocument();
    fireEvent.click(archive.getByTestId('archive-entry-11'));
    expect(archive.getByTestId('quick-archive-result')).toHaveTextContent(
      '14 p.2/4 sanaa1:202 yritystä',
    );
    fireEvent.click(archive.getByRole('button', { name: 'Seuraava pelaamaton' }));
    expect(archive.getByText('Pikakenno #10')).toBeInTheDocument();
    expect(archive.queryByTitle(/Keskikirjain/)).toBeNull();
    fireEvent.click(archive.getByRole('button', { name: 'Avaa' }));
    await waitFor(() => expect(useQuickGameStore.getState().game?.number).toBe(10));
    expect(fetchQuickGame).toHaveBeenCalledWith('2027-01-08');
    await startGame('Aloita');
    pass(61_000);
    expect(
      JSON.parse(window.localStorage.getItem('sanakenno_quick_2027-01-08')!) as QuickDay,
    ).toMatchObject({ played_on: '2027-01-10' });

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tähän päivään' }));
    await waitFor(() => expect(useQuickGameStore.getState().game?.number).toBe(12));
  });

  it('plays a fetched game offline, and tells when there is none', async () => {
    fetchQuickGame.mockRejectedValue(new Error('offline'));
    open('/pikakenno');
    expect(await screen.findByRole('alert', undefined, SLOW)).toHaveTextContent(
      'Lataus epäonnistui',
    );
    fetchQuickGame.mockResolvedValueOnce(GAME);
    fireEvent.click(screen.getByRole('button', { name: 'Yritä uudelleen' }));
    expect(await screen.findByRole('button', { name: 'Aloita' })).toBeInTheDocument();
    cleanup();
    queryCache.clear();
    open('/pikakenno');
    await startGame('Aloita');
  });

  it('opens from the short address, and not at all while it is closed', async () => {
    open('/pika');
    expect(await screen.findByRole('button', { name: 'Aloita' }, SLOW)).toBeInTheDocument();
    expect(window.location.pathname).toBe('/pikakenno');
    cleanup();
    queryCache.clear();

    window.localStorage.clear();
    server.open = false;
    open('/pikakenno');
    expect(await screen.findByRole('button', { name: 'Peliohjeet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aloita' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Pikakenno' })).toBeNull();
  });
});
