import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STATS_STORAGE_KEY,
  type PlayerStats,
  type PuzzleResponse,
  type SyncPayload,
  type SyncProgressPayload,
  type SyncProgressResponse,
} from '../../packages/shared/src/index.js';
import { PROGRESS_CLEARED_AT_KEY } from '../../packages/web/src/features/gameplay/clear-marker.js';
import {
  loadFromStorage,
  puzzleStateKey,
  saveToStorage,
} from '../../packages/web/src/features/gameplay/storage.js';
import {
  AUTH_TOKEN_STORAGE_KEY,
  PLAYER_KEY_STORAGE_KEY,
} from '../../packages/web/src/features/player-sync/sync-reconcile.js';
import {
  buildPuzzle,
  closeTabs,
  fireStorageEvent,
  openTab,
  settle,
  stored,
  storedWordList,
  type Tab,
} from './two-tabs.js';

const api = vi.hoisted(() => ({
  fetchPlayerMe: vi.fn(),
  fetchPlayerSync: vi.fn(),
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postPlayerAuthInit: vi.fn(),
  postPlayerLogout: vi.fn(),
  postPlayerTransferUse: vi.fn(),
  postSyncPreferences: vi.fn(),
  postSyncProgress: vi.fn(),
  postWordFind: vi.fn(),
}));

vi.mock('../../packages/web/src/api/client.js', () => api);

const SLOT = 9;
const TOKEN = 'token-from-before';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

function statsRecords() {
  return loadFromStorage<PlayerStats>(STATS_STORAGE_KEY)?.records ?? [];
}

function serverState(slot: number, words: string[]): NonNullable<SyncProgressResponse['state']> {
  return {
    puzzle_number: slot,
    found_words: words,
    score: words.length,
    hints_unlocked: [],
    started_at: 0,
    total_paused_ms: 0,
    score_before_hints: null,
    revealed: false,
    elapsed_ms: 90_000,
  };
}

function sentWords(): string[][] {
  return api.postSyncProgress.mock.calls.map(
    (call) => (call[1] as SyncProgressPayload).found_words,
  );
}

/** `there` deletes the progress of this browser. `here` is told nothing unless a test says so. */
describe('deleting progress while another tab is open', () => {
  let puzzle: PuzzleResponse;
  let here: Tab;
  let there: Tab;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.resetAllMocks();
    api.postPlayerLogout.mockResolvedValue(undefined);
    api.postSyncPreferences.mockResolvedValue(undefined);
    api.postSyncProgress.mockResolvedValue({ status: 'synced' });
    window.localStorage.clear();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, TOKEN);

    puzzle = await buildPuzzle(SLOT);
    here = await openTab(puzzle);
    there = await openTab(puzzle);
    await here.submit('kala');
    here.game.getState().unlockHint('tier1');
    here.game.getState().tickTimer(60_000);
    await settle();
    api.postSyncProgress.mockClear();
  });

  afterEach(() => {
    closeTabs();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('brings nothing back when this tab’s timer saves', async () => {
    await there.clear();
    const { timerEpoch } = here.game.getState();
    here.game.getState().tickTimer(75_000);

    expect(stored(SLOT)).toBeNull();
    expect(here.game.getState()).toMatchObject({ score: 0, scoreBeforeHints: null, elapsedMs: 0 });
    expect(here.words()).toEqual([]);
    expect(here.game.getState().hintsUnlocked.size).toBe(0);
    expect(here.game.getState().timerEpoch).toBeGreaterThan(timerEpoch);

    here.game.getState().tickTimer(15_000);
    expect(stored(SLOT)).toMatchObject({ foundWords: [], hintsUnlocked: [], elapsedMs: 15_000 });
    expect(statsRecords()).toEqual([]);
  });

  it('keeps only the word the other tab has saved since', async () => {
    await there.clear();
    await there.submit('lakana');
    here.game.getState().tickTimer(75_000);
    expect(storedWordList(SLOT)).toEqual(['lakana']);
    await settle();

    expect(here.words()).toEqual(['lakana']);
    here.game.getState().saveState();
    expect(storedWordList(SLOT)).toEqual(['lakana']);
    expect(stored(SLOT)).toMatchObject({ score: 6, hintsUnlocked: [], elapsedMs: 0 });
  });

  it('puts nothing old in state, stats or the sync payload when a word is submitted', async () => {
    await there.clear();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, 'token-from-after');
    await here.submit('kana');
    await vi.runAllTimersAsync();

    expect(here.words()).toEqual(['kana']);
    expect(here.game.getState()).toMatchObject({ score: 1, scoreBeforeHints: null, elapsedMs: 0 });
    expect(stored(SLOT)).toMatchObject({ foundWords: ['kana'], hintsUnlocked: [], elapsedMs: 0 });
    expect(statsRecords()).toEqual([
      expect.objectContaining({ words_found: 1, best_score: 1, hints_used: 0, elapsed_ms: 0 }),
    ]);
    expect(api.postSyncProgress).toHaveBeenCalledTimes(1);
    expect(api.postSyncProgress).toHaveBeenCalledWith(
      'token-from-after',
      expect.objectContaining({ found_words: ['kana'], hints_unlocked: [], elapsed_ms: 0 }),
    );
  });

  it('lets a word that was found before the clear be found again', async () => {
    await there.clear();
    await here.submit('kala');
    expect(here.ui.getState().message).toBe('+1');
    expect(storedWordList(SLOT)).toEqual(['kala']);
  });

  it('puts nothing old in state, stats or the sync payload when a hint is unlocked', async () => {
    await there.clear();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, 'token-from-after');
    here.game.getState().unlockHint('tier2');
    await settle();

    expect(here.words()).toEqual([]);
    expect(stored(SLOT)).toMatchObject({
      foundWords: [],
      hintsUnlocked: ['tier2'],
      scoreBeforeHints: 0,
      elapsedMs: 0,
    });
    expect(statsRecords()).toEqual([]);
    expect(api.postSyncProgress).toHaveBeenCalledTimes(1);
    expect(api.postSyncProgress).toHaveBeenCalledWith(
      'token-from-after',
      expect.objectContaining({ found_words: [], hints_unlocked: ['tier2'], elapsed_ms: 0 }),
    );
  });

  it('empties this tab’s board at once when the event arrives', async () => {
    await there.clear();
    here.type('kan');
    fireStorageEvent(PROGRESS_CLEARED_AT_KEY);

    expect(here.words()).toEqual([]);
    expect(here.game.getState()).toMatchObject({ score: 0, elapsedMs: 0, currentWord: 'kan' });
    expect(here.game.getState().hintsUnlocked.size).toBe(0);
  });

  it('never sends progress that was queued before the clear', async () => {
    await here.submit('kana');
    await there.clear();
    await vi.runAllTimersAsync();
    await here.auth.getState().flushPendingSync();

    expect(api.postSyncProgress).not.toHaveBeenCalled();
    expect(api.postPlayerAuthInit).not.toHaveBeenCalled();
  });

  it('drops the queued rest and the answer when the clear happens during a flush', async () => {
    const answer = deferred<SyncProgressResponse>();
    api.postSyncProgress.mockReturnValueOnce(answer.promise);
    await here.submit('kana');
    here.auth.getState().syncProgressDebounced({
      ...(serverState(SLOT + 1, ['sana']) as unknown as SyncProgressPayload),
      date: '2026-04-10',
    });
    const flushing = here.auth.getState().flushPendingSync();
    await settle();
    expect(sentWords()).toEqual([['kala', 'kana']]);

    await there.clear();
    answer.resolve({ status: 'synced', state: serverState(SLOT, ['kala', 'kana']) });
    await flushing;
    await vi.runAllTimersAsync();

    expect(sentWords()).toEqual([['kala', 'kana']]);
    expect(stored(SLOT)).toBeNull();
    expect(statsRecords()).toEqual([]);
  });

  it('still sends a word that is found while an answer from before the clear is awaited', async () => {
    const answer = deferred<SyncProgressResponse>();
    api.postSyncProgress.mockReturnValueOnce(answer.promise);
    await here.submit('kana');
    const flushing = here.auth.getState().flushPendingSync();
    await settle();
    await there.clear();
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, 'token-from-after');
    await here.submit('sana');
    answer.resolve({ status: 'synced', state: serverState(SLOT, ['kala', 'kana']) });
    await flushing;

    expect(api.postSyncProgress).toHaveBeenLastCalledWith(
      'token-from-after',
      expect.objectContaining({ found_words: ['sana'] }),
    );
    expect(storedWordList(SLOT)).toEqual(['sana']);
  });

  it('ignores a pull and a push that the clear overtook', async () => {
    const pulled = deferred<SyncPayload>();
    api.fetchPlayerSync.mockReturnValueOnce(pulled.promise);
    const pulling = here.auth.getState().pullAndMerge();
    await there.clear();
    pulled.resolve({
      stats: { version: 1, records: [] },
      puzzle_states: [serverState(SLOT, ['kala'])],
    });
    expect(await pulling).toBe(false);
    expect(stored(SLOT)).toBeNull();

    // The pull itself is fine this time, and the clear comes while local progress is pushed.
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, TOKEN);
    await there.submit('lakana');
    api.postSyncProgress.mockClear();
    const pushed = deferred<SyncProgressResponse>();
    api.postSyncProgress.mockReturnValueOnce(pushed.promise);
    api.fetchPlayerSync.mockResolvedValueOnce({
      stats: { version: 1, records: [] },
      puzzle_states: [],
    });
    const pushing = here.auth.getState().pullAndMerge();
    await settle();
    expect(sentWords()).toEqual([['lakana']]);
    await there.clear();
    pushed.resolve({ status: 'synced', state: serverState(SLOT, ['lakana']) });
    expect(await pushing).toBe(false);
    expect(stored(SLOT)).toBeNull();
  });

  it.each([
    ['session recovery', 'f'.repeat(64), (tab: Tab) => tab.auth.getState().initPlayer()],
    ['new identity', null, (tab: Tab) => tab.auth.getState().initPlayer()],
    ['device linking', null, (tab: Tab) => tab.auth.getState().useTransfer('123456')],
  ])('ignores the answer of a %s that the clear overtook', async (_name, playerKey, start) => {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    if (playerKey) saveToStorage(PLAYER_KEY_STORAGE_KEY, playerKey);
    api.postPlayerAuthInit.mockResolvedValue({
      player_key: 'e'.repeat(64),
      token: 'new-token',
      player_id: 5,
    });
    const answer = deferred<unknown>();
    api.postPlayerTransferUse.mockReturnValueOnce(answer.promise);

    const starting = start(here);
    await settle();
    expect(api.postPlayerTransferUse).toHaveBeenCalledTimes(1);
    await there.clear();
    answer.resolve({
      token: 'token-holding-old-words',
      player_id: 5,
      session_count: 1,
      stats: { version: 1, records: [] },
      puzzle_states: [serverState(SLOT, ['kala'])],
    });
    await starting;

    expect(stored(SLOT)).toBeNull();
    expect(loadFromStorage(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
    expect(here.auth.getState().isLoading).toBe(false);
  });

  it('keeps words in memory after a quota error instead of treating them as cleared', async () => {
    window.localStorage.removeItem(puzzleStateKey(SLOT));
    const original = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key === puzzleStateKey(SLOT)) throw new DOMException('full', 'QuotaExceededError');
      original.call(this, key, value);
    });
    await here.submit('kana');
    here.game.getState().tickTimer(75_000);
    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();
    expect(stored(SLOT)).toBeNull();
    expect(here.words()).toEqual(['kala', 'kana']);

    full.mockRestore();
    here.game.getState().tickTimer(90_000);
    expect(storedWordList(SLOT)).toEqual(['kala', 'kana']);
  });
});
