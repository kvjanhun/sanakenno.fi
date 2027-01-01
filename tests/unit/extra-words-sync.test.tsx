import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_TOKEN_STORAGE_KEY,
  type ExtraWordsSync,
  type PuzzleResponse,
} from '@sanakenno/shared';
import {
  bonusStateKey,
  readFoundBonusWords,
  saveFoundBonusWords,
} from '../../packages/web/src/features/bonus-words/bonus-storage.js';
import { queueBonusWordsSync } from '../../packages/web/src/features/bonus-words/bonus-sync.js';
import { useBonusWordsStore } from '../../packages/web/src/features/bonus-words/useBonusWordsStore.js';
import { writeClearMarker } from '../../packages/web/src/features/gameplay/clear-marker.js';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';

const SLOT = 7;
let puzzle: PuzzleResponse;
let bonusHashes: string[];
let unlocked: boolean;
/** What the player's other devices have saved. */
let saved: ExtraWordsSync['puzzles'];
const postSyncExtraWords = vi.hoisted(() => vi.fn());

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  apiClient: {
    api: { puzzle: { $get: async () => ({ ok: true, status: 200, json: async () => puzzle }) } },
  },
  fetchSupporterStatus: async () => ({ unlocked }),
  fetchBonusWords: async () => ({ puzzle_number: SLOT, word_hashes: bonusHashes }),
  fetchPlayerMe: async () => ({ player_id: 1, session_count: 1 }),
  fetchPlayerSync: async () => null,
  postPlayerDeviceKey: async () => ({ player_key: 'a'.repeat(64) }),
  postPlayerLogout: vi.fn().mockResolvedValue(undefined),
  postSyncExtraWords,
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
}));

const puzzleOf = (number: number) => ({ game: 'sanakenno' as const, number });
const entry = (slot: number, words: string[]) => ({
  game: 'sanakenno' as const,
  puzzle_number: slot,
  words,
});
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
const openUnlocked = async () => {
  await open();
  await waitFor(() => expect(useBonusWordsStore.getState().hashes.size).toBeGreaterThan(0));
  await waitFor(() => expect(postSyncExtraWords).toHaveBeenCalled());
};
const submit = (word: string) =>
  act(async () => {
    useGameStore.setState({ currentWord: word });
    await useGameStore.getState().submitWord();
  });
const openAchievements = async () => {
  act(() => useUiStore.getState().setShowStats(true));
  fireEvent.click(await screen.findByRole('tab', { name: /Saavutukset/, hidden: true }));
};

describe('Extra words on several devices (Spec 110)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token');
    useGameStore.getState().reset();
    useBonusWordsStore.getState().clear();
    useAuthStore.setState({ playerId: 1, isLoggedIn: true });
    useUiStore.setState({ showStats: false, announcementQueue: [] });
    unlocked = true;
    saved = [];
    postSyncExtraWords.mockReset().mockImplementation(async () => ({ puzzles: saved }));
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
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('sends a find when the page is hidden, and everything at the start', async () => {
    saveFoundBonusWords(puzzleOf(3), ['sana']);
    await openUnlocked();
    expect(postSyncExtraWords.mock.calls[0]).toEqual([
      'token',
      { puzzles: [entry(3, ['sana'])] },
      false,
    ]);
    postSyncExtraWords.mockClear();

    await submit('alasi');
    expect(postSyncExtraWords).not.toHaveBeenCalled();
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(postSyncExtraWords.mock.calls).toEqual([
      ['token', { puzzles: [entry(SLOT, ['alasi'])] }, true],
    ]);
  });

  it('sends finds together after a short delay', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await submit('alasi');
    await submit('kansaliike');
    await act(() => vi.advanceTimersByTimeAsync(1400));
    expect(postSyncExtraWords).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(postSyncExtraWords.mock.calls).toEqual([
      ['token', { puzzles: [entry(SLOT, ['alasi', 'kansaliike'])] }, true],
    ]);
  });

  it('sends a find again on reconnecting when the first try failed', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear().mockRejectedValueOnce(new Error('offline'));
    await submit('alasi');
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    expect(postSyncExtraWords).toHaveBeenCalledTimes(1);
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(postSyncExtraWords).toHaveBeenCalledTimes(2);
    expect(postSyncExtraWords.mock.lastCall![1]).toEqual({ puzzles: [entry(SLOT, ['alasi'])] });
  });

  it('takes in new words on returning to the app, at most once a minute', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    saved = [entry(SLOT, ['kansaliike'])];
    const comeBack = () =>
      act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 30_000);
    await comeBack();
    expect(postSyncExtraWords).not.toHaveBeenCalled();
    clock.mockReturnValue(now + 61_000);
    await comeBack();
    clock.mockRestore();
    expect(postSyncExtraWords).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('kansaliike')).toBeInTheDocument();
  });

  it('shows words from another device and counts them in the achievement', async () => {
    saveFoundBonusWords(puzzleOf(SLOT), ['alasi']);
    saved = [entry(SLOT, ['kansaliike']), entry(2, ['eka', 'toka', 'kolmas', 'neljäs'])];
    await openUnlocked();
    await waitFor(() => {
      const foundSection = screen.getByTestId('found-words');
      const bonusItems = [...foundSection.querySelectorAll('[data-bonus="true"]')].map(
        (el) => el.textContent,
      );
      expect(bonusItems).toEqual(['kansaliike', 'alasi']);
    });
    expect(screen.getByTestId('toggle-extra-words')).toHaveTextContent('Lisäsanat 2/2');
    expect(readFoundBonusWords(puzzleOf(SLOT))).toEqual(['alasi', 'kansaliike']);

    act(() => useUiStore.getState().setShowStats(true));
    const summaryCard = within(
      await screen
        .findByRole('heading', { name: 'Lisäsanat', hidden: true })
        .then((el) => el.closest('[data-stats-section="extra-words"]') as HTMLElement),
    );
    expect(summaryCard.getByText('6')).toBeInTheDocument();
    expect(summaryCard.getByText('2')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('tab', { name: /Saavutukset/, hidden: true }));
    const card = within(await screen.findByTestId('achievement-card-extra_words'));
    expect(card.getByText('Löytöretkeilijä')).toBeInTheDocument();
    expect(card.getByText('6 / 25')).toBeInTheDocument();
    expect(useGameStore.getState().score).toBe(0);
  });

  it('brings nothing back when the answer arrives after the progress was deleted', async () => {
    let answer: (value: ExtraWordsSync) => void = () => undefined;
    postSyncExtraWords.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await openUnlocked();
    act(() => clearAllLocalProgress());
    await act(async () => answer({ puzzles: [entry(SLOT, ['alasi'])] }));
    expect(readFoundBonusWords(puzzleOf(SLOT))).toEqual([]);
  });

  it('takes no words of the earlier player after pairing with another', async () => {
    let answer: (value: ExtraWordsSync) => void = () => undefined;
    postSyncExtraWords.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await openUnlocked();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'other');
    act(() => useAuthStore.setState({ playerId: 2 }));
    await waitFor(() => expect(postSyncExtraWords).toHaveBeenCalledTimes(2));
    expect(postSyncExtraWords.mock.calls[1]![0]).toBe('other');
    await act(async () => answer({ puzzles: [entry(SLOT, ['alasi'])] }));
    expect(readFoundBonusWords(puzzleOf(SLOT))).toEqual([]);
  });

  it('announces completion and a tier when their limits are reached', async () => {
    saveFoundBonusWords(puzzleOf(2), ['eka', 'toka', 'kolmas']);
    await openUnlocked();
    const enqueue = vi.spyOn(useUiStore.getState(), 'enqueueAnnouncement');
    await submit('alasi');
    expect(enqueue).not.toHaveBeenCalled();
    await submit('kansaliike');
    expect(enqueue).toHaveBeenCalledTimes(2);
    expect(enqueue.mock.calls[0]![0]).toMatchObject({
      category: 'bonus_words_cleared',
      title: 'Kaikki lisäsanat löydetty!',
      metaPill: '2/2',
    });
    expect(enqueue.mock.calls[1]![0]).toMatchObject({
      achievementId: 'extra_words',
      subtitle: 'Uusi saavutus',
      amount: '5 sanaa',
      tierName: 'Pronssi',
    });
    enqueue.mockRestore();
  });

  it('cancels the pending send when progress is cleared in the same tab', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    saved = [entry(SLOT, ['alasi'])];
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await submit('alasi');
    act(() => clearAllLocalProgress());
    await act(() => vi.advanceTimersByTimeAsync(2000));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(postSyncExtraWords).not.toHaveBeenCalled();
    expect(readFoundBonusWords(puzzleOf(SLOT))).toEqual([]);
  });

  it('drops the pending send when another tab clears progress during the delay', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    saved = [entry(SLOT, ['alasi'])];
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await submit('alasi');
    // Simulate another tab deleting local progress and bumping the clear marker
    window.localStorage.removeItem(bonusStateKey(puzzleOf(SLOT)));
    writeClearMarker();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(postSyncExtraWords).not.toHaveBeenCalled();
    expect(readFoundBonusWords(puzzleOf(SLOT))).toEqual([]);
  });

  it('drops pre-clear queued puzzles when a new bonus word is queued after a cross-tab clear', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    saveFoundBonusWords(puzzleOf(3), ['sana']);
    queueBonusWordsSync(puzzleOf(3));
    writeClearMarker();
    // Keep post-clear find under the new marker; puzzle 3 must be dropped from the batch
    await submit('alasi');
    await act(() => vi.advanceTimersByTimeAsync(1600));
    expect(postSyncExtraWords.mock.calls).toEqual([
      ['token', { puzzles: [entry(SLOT, ['alasi'])] }, true],
    ]);
  });

  it('cancels the pending send on logout before immediately signing in as another player', async () => {
    await openUnlocked();
    postSyncExtraWords.mockClear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await submit('alasi');
    await act(async () => {
      await useAuthStore.getState().logout();
    });
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'other');
    act(() => useAuthStore.setState({ playerId: 2, isLoggedIn: true }));
    await act(() => vi.advanceTimersByTimeAsync(2000));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    const partialCalls = postSyncExtraWords.mock.calls.filter(([, , only]) => only === true);
    expect(partialCalls).toEqual([]);
  });

  it('sends nothing and shows no achievement to a player without the feature', async () => {
    unlocked = false;
    saveFoundBonusWords(puzzleOf(SLOT), ['alasi']);
    await open();
    await openAchievements();
    expect(await screen.findByTestId('achievement-card-streak')).toBeInTheDocument();
    expect(screen.queryByTestId('achievement-card-extra_words')).toBeNull();
    expect(postSyncExtraWords).not.toHaveBeenCalled();
  });
});
