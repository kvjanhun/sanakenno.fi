import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse } from '@sanakenno/shared';
import { saveFoundBonusWords } from '../../packages/web/src/features/bonus-words/bonus-storage.js';
import { useBonusWordsStore } from '../../packages/web/src/features/bonus-words/useBonusWordsStore.js';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { PROGRESS_CLEARED_AT_KEY } from '../../packages/web/src/features/gameplay/clear-marker.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { puzzleStateKey } from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';

const SLOT = 7;
let puzzle: PuzzleResponse;
let bonusHashes: string[];
let unlocked: boolean;
let offline: boolean;
const postFailedGuess = vi.hoisted(() => vi.fn());
const fetchBonusWords = vi.hoisted(() => vi.fn());
const postWordFind = vi.hoisted(() => vi.fn());

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  apiClient: {
    api: {
      puzzle: { $get: async () => ({ ok: true, status: 200, json: async () => puzzle }) },
      player: { auth: { init: { $post: async () => ({ ok: false, status: 400 }) } } },
    },
  },
  fetchSupporterStatus: async () => {
    if (offline) throw new Error('offline');
    return { unlocked };
  },
  fetchBonusWords,
  postAchievement: vi.fn(),
  postFailedGuess,
  postWordFind,
}));

const open = async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GameplayView />
    </QueryClientProvider>,
  );
  await screen.findByTestId('hex-cell-a');
};
const bonusLoaded = () =>
  waitFor(() => expect(useBonusWordsStore.getState().hashes.size).toBeGreaterThan(0));
const submit = (word: string) =>
  act(async () => {
    useGameStore.setState({ currentWord: word });
    await useGameStore.getState().submitWord();
  });

describe('Bonus words in the game (Spec 105)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    useGameStore.getState().reset();
    useBonusWordsStore.getState().clear();
    postFailedGuess.mockClear();
    postWordFind.mockClear();
    unlocked = true;
    offline = false;
    fetchBonusWords.mockReset().mockImplementation(async () => {
      if (offline) throw new Error('offline');
      return { puzzle_number: SLOT, word_hashes: bonusHashes };
    });
    bonusHashes = await Promise.all(['alasi', 'kansaliike'].map(hashWord));
    puzzle = {
      center: 'a',
      letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
      word_hashes: await Promise.all(['kana', 'kala'].map(hashWord)),
      hint_data: {
        word_count: 2,
        pangram_count: 0,
        by_letter: { k: 2 },
        by_length: { '4': 2 },
        by_pair: { ka: 2 },
      },
      max_score: 2,
      puzzle_number: SLOT,
      display_number: 3,
      total_puzzles: 10,
    };
  });
  afterEach(cleanup);

  it('merges bonus words inline with n/N toggle, toast-only points, and leaves the board alone', async () => {
    await open();
    await bonusLoaded();
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 0/2');
    await submit('kana');
    const queueSync = vi.spyOn(useAuthStore.getState(), 'syncProgressDebounced');
    postWordFind.mockClear();
    const board = window.localStorage.getItem(puzzleStateKey(SLOT));

    await submit('alasi');
    expect(useUiStore.getState()).toMatchObject({ message: '+5', secondaryMessage: 'Lisäsana!' });
    await submit('kansaliike');
    // 10 + 7 for using all the letters
    expect(useUiStore.getState()).toMatchObject({ message: '+17', secondaryMessage: 'Lisäsana!' });
    const announcements = [
      useUiStore.getState().activeAnnouncement,
      ...useUiStore.getState().announcementQueue,
    ];
    expect(announcements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: 'bonus_words_cleared',
          title: 'Kaikki lisäsanat löydetty!',
          metaPill: '2/2',
        }),
      ]),
    );
    expect(postFailedGuess).not.toHaveBeenCalled();
    expect(postWordFind).not.toHaveBeenCalled();
    expect(queueSync).not.toHaveBeenCalled();
    queueSync.mockRestore();

    expect(screen.queryByTestId('bonus-words')).toBeNull();
    const section = screen.getByTestId('found-words');
    const bonusPills = [...section.querySelectorAll('[data-bonus="true"]')];
    expect(bonusPills.map((el) => el.textContent)).toEqual(['kansaliike', 'alasi']);
    expect(bonusPills[0]).toHaveClass('bonus-word-pill');
    expect(section.textContent).not.toContain('+22 p.');
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 2/2');

    // Toggle hides and restores extra words in both collapsed and expanded views
    const toggle = screen.getByTestId('toggle-extra-words');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(section.querySelectorAll('[data-bonus="true"]')).toHaveLength(0);
    fireEvent.click(toggle);
    expect(section.querySelectorAll('[data-bonus="true"]')).toHaveLength(2);

    // Expanded view merges alphabetically and highlights bonus words in accent color
    fireEvent.click(within(section).getByRole('button', { name: /Kaikki/ }));
    const expandedBonus = [...section.querySelectorAll('li[data-bonus="true"]')];
    expect(expandedBonus.map((el) => el.textContent)).toEqual(['alasi', 'kansaliike']);
    expect((expandedBonus[0] as HTMLElement).style.color).toBe('var(--color-link)');

    const { foundWords, score } = useGameStore.getState();
    expect([...foundWords]).toEqual(['kana']);
    expect(score).toBe(1);
    expect(JSON.parse(window.localStorage.getItem(puzzleStateKey(SLOT))!)).toMatchObject({
      foundWords: JSON.parse(board!).foundWords,
      score: JSON.parse(board!).score,
    });

    await submit('alasi');
    expect(useUiStore.getState().message).toBe('Löysit jo tämän!');
    expect(useUiStore.getState().lastResubmittedWord).toBe('alasi');
    expect(section.querySelectorAll('[data-refound="true"]')).toHaveLength(1);
    expect(section.querySelector('[data-refound="true"]')?.textContent).toBe('alasi');
  });

  it('keeps keys enabled after Täysi kenno until all extra words are found', async () => {
    await open();
    await bonusLoaded();
    await submit('kana');
    await submit('kala');
    expect(screen.getByTestId('hex-cell-a')).not.toHaveAttribute('aria-disabled', 'true');

    await submit('alasi');
    expect(screen.getByTestId('hex-cell-a')).not.toHaveAttribute('aria-disabled', 'true');
    await submit('kansaliike');
    expect(screen.getByTestId('hex-cell-a')).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps found words over an offline reload, and deletes them with the progress', async () => {
    await open();
    await bonusLoaded();
    await submit('alasi');
    cleanup();
    useBonusWordsStore.getState().clear();
    offline = true;

    await open();
    expect(await screen.findByText('alasi')).toBeInTheDocument();
    act(() => clearAllLocalProgress());
    await waitFor(() =>
      expect(
        screen.getByTestId('found-words').querySelectorAll('[data-bonus="true"]'),
      ).toHaveLength(0),
    );
    await submit('alasi');
    expect(useUiStore.getState().secondaryMessage).toBe('Lisäsana!');
  });

  it('treats the word as unknown for a player without the feature', async () => {
    unlocked = false;
    await open();
    await submit('alasi');
    expect(fetchBonusWords).not.toHaveBeenCalled();
    expect(useUiStore.getState().message).toBe('Ei sanakirjassa');
    expect(postFailedGuess).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('toggle-extra-words')).toBeNull();
  });

  it('clears displayed bonus words when another tab writes PROGRESS_CLEARED_AT_KEY', async () => {
    await open();
    await bonusLoaded();
    await submit('alasi');
    expect(within(screen.getByTestId('found-words')).getByText('alasi')).toBeInTheDocument();

    // Simulate another tab clearing progress and writing the clear marker.
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PROGRESS_CLEARED_AT_KEY, newValue: '123-abc' }),
      );
    });

    await waitFor(() => expect(useBonusWordsStore.getState().found).toEqual([]));
    await waitFor(() =>
      expect(
        screen.getByTestId('found-words').querySelectorAll('[data-bonus="true"]'),
      ).toHaveLength(0),
    );
  });

  it('refreshes bonus words when another tab calls localStorage.clear() (key === null)', async () => {
    await open();
    await bonusLoaded();
    await submit('alasi');
    expect(within(screen.getByTestId('found-words')).getByText('alasi')).toBeInTheDocument();

    // Simulate another tab calling localStorage.clear().
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });

    await waitFor(() => expect(useBonusWordsStore.getState().found).toEqual([]));
    await waitFor(() =>
      expect(
        screen.getByTestId('found-words').querySelectorAll('[data-bonus="true"]'),
      ).toHaveLength(0),
    );
  });

  it('refreshes bonus words on visibilitychange and persisted pageshow', async () => {
    await open();
    await bonusLoaded();
    expect(screen.getByTestId('found-words').querySelectorAll('[data-bonus="true"]')).toHaveLength(
      0,
    );

    // Simulate another tab finding a word while this tab was hidden.
    saveFoundBonusWords({ game: 'sanakenno', number: SLOT }, ['alasi']);
    const visibilitySpy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    try {
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await waitFor(() => expect(useBonusWordsStore.getState().found).toEqual(['alasi']));
      expect(within(screen.getByTestId('found-words')).getByText('alasi')).toBeInTheDocument();
    } finally {
      visibilitySpy.mockRestore();
    }

    // Simulate another tab clearing progress before this tab returns from bfcache.
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    });
    await waitFor(() => expect(useBonusWordsStore.getState().found).toEqual([]));
    await waitFor(() =>
      expect(
        screen.getByTestId('found-words').querySelectorAll('[data-bonus="true"]'),
      ).toHaveLength(0),
    );
  });

  it('refreshes stale found list when submit hits a cross-tab repeat', async () => {
    await open();
    await bonusLoaded();
    expect(useBonusWordsStore.getState().found).toEqual([]);

    // Another tab saved 'alasi' before this tab received any storage event.
    saveFoundBonusWords({ game: 'sanakenno', number: SLOT }, ['alasi']);

    await submit('alasi');
    expect(useUiStore.getState().message).toBe('Löysit jo tämän!');
    await waitFor(() => expect(useBonusWordsStore.getState().found).toEqual(['alasi']));
    expect(within(screen.getByTestId('found-words')).getByText('alasi')).toBeInTheDocument();
  });

  it('shows the collapsible Lisäsanat rules card only for supporters', async () => {
    await open();
    await bonusLoaded();
    act(() => useUiStore.getState().setShowRules(true));
    const section = (await screen.findByText('Lisäsanat', { selector: 'h3' })).closest('details');
    expect(section).not.toBeNull();
    expect(section!.open).toBe(false);
    fireEvent.click(screen.getByText('Lisäsanat', { selector: 'h3' }));
    expect(section!.open).toBe(true);
    expect(section).toHaveTextContent('oma yhteenveto ja oma saavutus');
    expect(section).toHaveTextContent('koskevat vain pelin varsinaisia sanoja');
    expect(section).toHaveTextContent('Täyden kennon jälkeen');
    act(() => useUiStore.getState().setShowRules(false));
    cleanup();

    unlocked = false;
    await open();
    act(() => useUiStore.getState().setShowRules(true));
    await screen.findByRole('heading', { name: 'Peliohjeet' });
    expect(screen.queryByText('Lisäsanat', { selector: 'h3' })).toBeNull();
    act(() => useUiStore.getState().setShowRules(false));
  });
});
