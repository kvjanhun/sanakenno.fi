import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay } from '@sanakenno/shared';
import { App, queryClient } from '../../packages/web/src/App.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import {
  refreshQuickDay,
  useQuickGameStore,
} from '../../packages/web/src/features/quick-game/useQuickGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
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
const timeOut = async () => {
  pass(90_000);
  while (useQuickGameStore.getState().phase === 'playing') pass(60_000);
  await screen.findByText(/Aika loppui!/);
};
const reveal = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Paljasta vastaukset' }));
  const dialog = within(screen.getByRole('alertdialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Paljasta vastaukset' }));
};
const dayFigures = () => screen.getByTestId('quick-day-figures').textContent;
const found = () => screen.queryByRole('region', { name: 'Löysit' });
const missed = () => screen.queryByRole('region', { name: 'Jäi löytämättä' });

describe('Tries of Pikakenno (Spec 115)', () => {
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

  it('ends a run early after a question that stops the clock, and counts the try (Spec 127)', async () => {
    const ask = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lopeta peli' }));
      return within(screen.getByRole('alertdialog'));
    };
    await play('Aloita', 'kala');
    pass(10_000);
    const dialog = ask();
    const before = useQuickGameStore.getState().elapsedMs;
    expect(dialog.getByText(/lasketaan yhdeksi yritykseksi/)).toBeInTheDocument();
    pass(20_000);
    type('sakila');
    expect(useQuickGameStore.getState()).toMatchObject({ elapsedMs: before, found: ['kala'] });
    fireEvent.click(dialog.getByRole('button', { name: 'Takaisin' }));
    pass(5_000);
    expect(useQuickGameStore.getState().elapsedMs).toBeGreaterThan(before);
    type('sakila');

    fireEvent.click(ask().getByRole('button', { name: 'Lopeta peli' }));
    expect(await screen.findByText('Peli päättyi!')).toBeInTheDocument();
    expect(dayFigures()).toBe('1/3yritystä14 p.päivän paras');
    expect(stored()).toMatchObject({ tries: 1, found: ['kala', 'sakila'], revealed_at: null });
    expect(stored()!.elapsed_ms).toBeLessThan(20_000);
    expect(stored()!.finished_at).not.toBeNull();

    // The third one ends the day also when it is ended early
    await play('Yritä uudestaan');
    fireEvent.click(ask().getByRole('button', { name: 'Lopeta peli' }));
    await play('Yritä uudestaan');
    const last = ask();
    expect(last.getByText(/viimeinen yritys/)).toBeInTheDocument();
    fireEvent.click(last.getByRole('button', { name: 'Lopeta peli' }));
    expect(stored()).toMatchObject({ tries: 3, found: ['kala', 'sakila'] });
    expect(stored()!.revealed_at).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Yritä uudestaan' })).toBeNull();
  });

  it('keeps the best run as a whole, counts the tries and hides the words until the last one', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    );
    await play('Aloita', 'kala');
    await timeOut();
    expect(dayFigures()).toBe('1/3yritystä1 p.päivän paras');
    expect(found()).toBeNull();
    expect(document.body.textContent).not.toContain('kala');
    expect(screen.getByText(/^Näet sanat kolmannen yrityksen jälkeen/)).toBeInTheDocument();

    await play('Yritä uudestaan', 'sakila');
    expect(stored()).toMatchObject({ tries: 2, found: ['kala'], score: 1 });
    await timeOut();
    const best = stored()!;
    expect(best).toMatchObject({ tries: 2, found: ['sakila'], score: 13, elapsed_ms: 75_000 });

    expect(document.body.textContent).not.toContain('sakila');
    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    await screen.findByRole('dialog');
    for (const tab of ['Kaikki pelit', 'Tänään']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(document.body.textContent).not.toContain('sakila');
    }
    act(() => useUiStore.getState().setShowStats(false));

    // Lasts longer than the best run in nothing that counts on its own
    await play('Yritä uudestaan', 'aika', 'kala', 'lasi');
    await timeOut();
    expect(screen.getByTestId('quick-score')).toHaveTextContent('3 p.');
    expect(dayFigures()).toBe('3/3yritystä13 p.päivän paras');
    // But it had the most words, which the achievements count
    expect(stored()).toEqual({
      ...best,
      tries: 3,
      most_words: 3,
      revealed_at: expect.any(Number) as number,
    });
    // It was the last one, so the day has ended
    expect(found()).toHaveTextContent('aikakalalasi');
    expect(missed()).toHaveTextContent('sakila');
    expect(screen.queryByRole('button', { name: 'Paljasta vastaukset' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Yritä uudestaan' })).toBeNull();

    // The best run and the most of any run are apart in today's statistics
    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    const stats = within(await screen.findByRole('dialog'));
    expect(stats.getByRole('tab', { selected: true })).toHaveTextContent('Tänään');
    expect(stats.getAllByText('Sanoja').map((label) => label.parentElement!.textContent)).toEqual([
      'Sanoja1',
      'Sanoja3',
    ]);
    expect(stats.getByText('Taso: Ällistyttävä')).toBeInTheDocument();
    fireEvent.click(stats.getByRole('tab', { name: 'Kaikki pelit' }));
    expect(stats.getByText('Yrityksiä päivässä')).toBeInTheDocument();
    act(() => useUiStore.getState().setShowStats(false));

    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Jaa päivän/ })));
    expect(writeText).toHaveBeenCalledWith(
      'Pikakenno #12\n\u{1F3C6} Ällistyttävä - 13 p.\n⚡ 1 sana - 1:15 - 3 yritystä\nsanakenno.fi/pikakenno',
    );
    vi.unstubAllGlobals();

    const ended = stored();
    await play('Pelaa harjoitukseksi', 'sakila', 'aika');
    await timeOut();
    expect(stored()).toEqual(ended);
  });

  it('ends the day with the best run when the answers are revealed', async () => {
    await play('Aloita', 'sakila');
    await timeOut();
    await play('Yritä uudestaan', 'kala');
    await timeOut();
    fireEvent.click(screen.getByRole('button', { name: 'Paljasta vastaukset' }));
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin' }));
    expect(stored()!.revealed_at).toBeNull();

    reveal();
    const ended = stored()!;
    expect(ended).toMatchObject({ found: ['sakila'], tries: 2 });
    expect(ended.revealed_at).toBeGreaterThan(0);
    // The words belong to the best run now
    expect(screen.getByTestId('quick-score')).toHaveTextContent('13 p.');
    expect(missed()).toHaveTextContent('aikakalalasi');
    expect(screen.queryByRole('button', { name: 'Paljasta vastaukset' })).toBeNull();

    await play('Pelaa harjoitukseksi', ...GAME.words);
    expect(await screen.findByText('Harjoitus: Kaikki sanat löydetty!')).toBeInTheDocument();
    expect(stored()).toEqual(ended);
  });

  it('ends the day when every word is found', async () => {
    await play('Aloita', ...GAME.words);
    expect(await screen.findByText('Kaikki sanat löydetty!')).toBeInTheDocument();
    expect(stored()!.revealed_at).toBe(stored()!.finished_at);
    expect(screen.getByRole('button', { name: 'Pelaa harjoitukseksi' })).toBeInTheDocument();
  });

  it('goes on with the same try after a reload', async () => {
    await play('Aloita', 'kala');
    await timeOut();
    await play('Yritä uudestaan', 'aika');
    pass(20_000);
    cleanup();
    queryClient.clear();
    render(<App />);
    expect(await screen.findByText('Pelisi jäi kesken.', undefined, SLOW)).toBeInTheDocument();
    await press('Jatka');
    expect(screen.getByRole('timer').textContent).toMatch(/^0:4[45]$/);
    expect(useQuickGameStore.getState().found).toEqual(['aika']);
    expect(stored()!.tries).toBe(2);
    await timeOut();

    // The last try ends the day also when it was continued
    await play('Yritä uudestaan');
    cleanup();
    queryClient.clear();
    render(<App />);
    await press('Jatka');
    await timeOut();
    expect(stored()!.tries).toBe(3);
    expect(stored()!.revealed_at).not.toBeNull();
  });

  it('does not count a run that another device ended by revealing the answers', async () => {
    window.localStorage.setItem('sanakenno_auth_token', JSON.stringify('token'));
    await play('Aloita', 'kala');
    await timeOut();
    pass(2_000);
    await waitFor(() => expect(postSyncQuickDay).toHaveBeenCalled());
    const revealed_at = Date.now();
    postSyncQuickDay.mockImplementation(async (_token: string, day: QuickDay) => ({
      ...day,
      revealed_at,
    }));
    pass(1_000);
    await play('Yritä uudestaan', 'sakila');
    pass(2_000);
    await waitFor(() => expect(stored()!.revealed_at).toBe(revealed_at));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    await timeOut();
    expect(screen.getByText('Harjoitus: Aika loppui!')).toBeInTheDocument();
    expect(stored()).toMatchObject({ found: ['kala'], score: 1, tries: 2 });
    useAuthStore.setState({ isLoggedIn: false });
  });

  it('takes no taps on the result right after the time ends', async () => {
    await play('Aloita', 'kala');
    await timeOut();
    expect(screen.getByTestId('quick-result')).toHaveStyle({ pointerEvents: 'none' });
    pass(1_000);
    expect(screen.getByTestId('quick-result')).not.toHaveStyle({ pointerEvents: 'none' });
  });

  it('keeps the typed word when Escape closes a menu', async () => {
    await press('Aloita');
    for (const key of 'kal') fireEvent.keyDown(window, { key });
    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });
    expect(useQuickGameStore.getState().typed).toBe('kal');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useQuickGameStore.getState().typed).toBe('');
  });

  it('remembers the best run, the tries and the reveal when nothing can be stored', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    try {
      await play('Aloita', 'sakila');
      await timeOut();
      await play('Yritä uudestaan', 'kala');
      await timeOut();
      expect(dayFigures()).toBe('2/3yritystä13 p.päivän paras');
      reveal();
      await press('Pelaa harjoitukseksi');
      expect(useQuickGameStore.getState().isReplay).toBe(true);
    } finally {
      setItem.mockRestore();
    }
  });

  it('keeps a better run and the reveal when the storage fills up after the first try', async () => {
    await play('Aloita', 'kala');
    await timeOut();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    try {
      await play('Yritä uudestaan', 'sakila');
      await timeOut();
      refreshQuickDay();
      await press('Yritä uudestaan');
      await timeOut();
      expect(dayFigures()).toBe('3/3yritystä13 p.päivän paras');
      refreshQuickDay();
      await press('Pelaa harjoitukseksi');
      expect(useQuickGameStore.getState().isReplay).toBe(true);
    } finally {
      setItem.mockRestore();
    }
  });

  describe('with another tab', () => {
    const RUN_KEY = 'sanakenno_quick_run_2027-01-10';
    /** What another tab does: writes to the storage and tells this one about the day. */
    const elsewhere = (day: Partial<QuickDay>, run: object | null) =>
      act(() => {
        window.localStorage.setItem(DAY_KEY, JSON.stringify({ ...stored(), ...day }));
        if (run) window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
        else window.localStorage.removeItem(RUN_KEY);
        window.dispatchEvent(new StorageEvent('storage', { key: DAY_KEY }));
      });
    const run = () => JSON.parse(window.localStorage.getItem(RUN_KEY) ?? 'null') as object | null;

    it('goes on from the same try played further there', async () => {
      await play('Aloita', 'kala');
      window.localStorage.setItem(
        RUN_KEY,
        JSON.stringify({ ...run(), found: ['kala', 'aika'], elapsed_ms: 40_000 }),
      );
      pass(1_100);
      expect(useQuickGameStore.getState().found).toEqual(['kala', 'aika']);
      expect(screen.getByRole('timer').textContent).toMatch(/^0:(30|29)$/);
    });

    it('shows the result of a try that ended there, and does not bring the try back', async () => {
      await play('Aloita', 'kala');
      elsewhere({ found: ['sakila'], score: 13, elapsed_ms: 75_000, finished_at: 5 }, null);
      expect(await screen.findByText('Aika loppui!')).toBeInTheDocument();
      expect(screen.getByTestId('quick-score')).toHaveTextContent('13 p.');
      window.dispatchEvent(new Event('pagehide'));
      expect(run()).toBeNull();
      expect(stored()).toMatchObject({ tries: 1, found: ['sakila'] });
    });

    it('leaves a new try there alone', async () => {
      await play('Aloita', 'kala');
      const theirs = { id: 'theirs', found: [], elapsed_ms: 3_000 };
      elsewhere({ score: 1, found: ['kala'], finished_at: 5, tries: 2 }, theirs);
      window.dispatchEvent(new Event('pagehide'));
      expect(run()).toEqual(theirs);
      expect(await screen.findByText('Pelisi jäi kesken.')).toBeInTheDocument();
    });

    it('starts no fourth try while the last one runs elsewhere', async () => {
      await play('Aloita', 'kala');
      await timeOut();
      await play('Yritä uudestaan', 'aika');
      // Another device began the last try, and its number arrives during this one
      elsewhere({ tries: 3 }, run());
      await timeOut();
      expect(stored()).toMatchObject({ tries: 3, revealed_at: null });
      expect(found()).toBeNull();
      expect(screen.queryByRole('button', { name: 'Yritä uudestaan' })).toBeNull();
      act(() => useQuickGameStore.getState().start());
      expect(useQuickGameStore.getState().phase).toBe('over');
      expect(stored()!.tries).toBe(3);
      reveal();
      expect(found()).toBeInTheDocument();
    });

    it('does not count a run that goes on after the answers were revealed there', async () => {
      await play('Aloita', 'kala');
      await timeOut();
      await play('Yritä uudestaan', 'sakila');
      elsewhere({ revealed_at: Date.now() }, null);
      const ended = stored();
      await timeOut();
      expect(screen.getByText('Harjoitus: Aika loppui!')).toBeInTheDocument();
      expect(stored()).toEqual(ended);

      // The same when this tab has not heard of it before the run ends
      cleanup();
      queryClient.clear();
      window.localStorage.clear();
      skipWelcome();
      render(<App />);
      await play('Aloita', 'kala');
      const revealed = { ...stored()!, finished_at: 5, revealed_at: 6 };
      window.localStorage.setItem(DAY_KEY, JSON.stringify(revealed));
      act(() => useQuickGameStore.getState().finish());
      expect(stored()).toEqual(revealed);
      expect(screen.getByText('Harjoitus: Peli päättyi!')).toBeInTheDocument();
    });
  });

  it('shows the tries in the statistics', async () => {
    await play('Aloita');
    await timeOut();
    await play('Yritä uudestaan');
    await timeOut();
    fireEvent.click(screen.getByRole('button', { name: 'Tilastot' }));
    const stats = within(await screen.findByRole('dialog'));
    expect(stats.getByText('Yrityksiä').parentElement).toHaveTextContent('2');
    fireEvent.click(stats.getByRole('tab', { name: 'Kaikki pelit' }));
    expect(stats.getByText('Yrityksiä päivässä').parentElement).toHaveTextContent('2,0');
  });

  it('has a green border on accept and a red one on delete, each until turned off, and always their colors', async () => {
    const borders = () =>
      ['OK', 'Poista'].map((name) => {
        const key = screen.getByRole('button', { name });
        const paths = [...key.querySelectorAll('path')].map((path) => path.style.stroke);
        return paths.find((stroke) => stroke.includes('--color-time')) ?? null;
      });
    const turn = async (name: RegExp) => {
      fireEvent.click(screen.getByRole('button', { name: 'Asetukset' }));
      fireEvent.click(await screen.findByRole('switch', { name }));
      fireEvent.click(screen.getByRole('button', { name: /Sulje/ }));
    };
    fireEvent.click(await screen.findByRole('button', { name: 'Asetukset' }));
    expect(await screen.findByRole('radiogroup', { name: 'Kätisyys' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Pelipainikkeet' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Sulje/ }));
    const [green, red] = ['var(--color-time-green-fill)', 'var(--color-time-red-fill)'];
    await play('Aloita');
    expect(borders()).toEqual([green, red]);
    await turn(/Hyväksy-painikkeen vihreä reuna/);
    expect(borders()).toEqual([null, red]);
    await turn(/Poista-painikkeen punainen reuna/);
    expect(borders()).toEqual([null, null]);
    const icons = ['OK', 'Poista'].map((name) => screen.getByRole('button', { name }).style.color);
    expect(icons).toEqual(['var(--color-on-message-ok)', 'var(--color-on-message-error)']);
    await turn(/Hyväksy-painikkeen vihreä reuna/);
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(borders()).toEqual([green, null]);
  });

  it('glows red for the last five seconds of the clock (Spec 116)', async () => {
    const glows = () => screen.getByTestId('play-area').hasAttribute('data-last-seconds');
    await play('Aloita');
    pass(54_500);
    expect(screen.getByRole('timer')).toHaveTextContent('0:06');
    expect(glows()).toBe(false);
    pass(1_000);
    expect(screen.getByRole('timer')).toHaveTextContent('0:05');
    expect(glows()).toBe(true);
    act(() => void window.dispatchEvent(new Event('blur')));
    expect(glows()).toBe(false);
    act(() => void window.dispatchEvent(new Event('focus')));
    pass(200);
    expect(glows()).toBe(true);
    type('kala');
    expect(glows()).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Asetukset' }));
    fireEvent.click(await screen.findByRole('switch', { name: /Punainen hehku lopussa/ }));
    fireEvent.click(screen.getByRole('button', { name: /Sulje/ }));
    pass(5_000);
    expect(screen.getByRole('timer').textContent).toMatch(/^0:0[1-5]$/);
    expect(glows()).toBe(false);
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(useDisplaySettingsStore.getState().lastSecondsGlow).toBe(false);
  });
});
