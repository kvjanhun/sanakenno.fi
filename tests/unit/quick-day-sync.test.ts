import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyQuickGame, QuickDay, SyncPayload } from '@sanakenno/shared';
import { clearAllLocalProgress } from '../../packages/web/src/features/player-sync/sync-local.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import {
  flushQuickDays,
  queueQuickDay,
} from '../../packages/web/src/features/quick-game/quick-day-sync.js';
import {
  quickDayKey,
  readQuickDay,
  readQuickRun,
} from '../../packages/web/src/features/quick-game/quick-storage.js';
import { useQuickGameStore } from '../../packages/web/src/features/quick-game/useQuickGameStore.js';

const api = vi.hoisted(() => ({
  postSyncQuickDay: vi.fn(),
  fetchPlayerSync: vi.fn(),
  postPlayerTransferUse: vi.fn(),
}));
vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  ...api,
}));

const day = (date: string, over: Partial<QuickDay> = {}): QuickDay => ({
  date,
  number: 1,
  found: ['aika'],
  score: 1,
  max_score: 16,
  word_count: 4,
  elapsed_ms: 20_000,
  played_on: date,
  finished_at: null,
  tries: 1,
  revealed_at: null,
  most_words: 0,
  most_pangrams: 0,
  longest_ms: 0,
  ...over,
});
const store = (value: QuickDay) =>
  window.localStorage.setItem(quickDayKey(value.date), JSON.stringify(value));
const payload = (quick_days?: QuickDay[]): SyncPayload => ({
  stats: { version: 1, records: [] },
  puzzle_states: [],
  preferences: null,
  ...(quick_days ? { quick_days } : {}),
});
const sent = () => api.postSyncQuickDay.mock.calls.map(([, value]) => value as QuickDay);

describe('Syncing the days of Pikakenno (Specs 109 and 115)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('sanakenno_auth_token', JSON.stringify('token'));
    api.fetchPlayerSync.mockReset();
    api.postSyncQuickDay
      .mockReset()
      .mockImplementation(async (_: string, value: QuickDay) => value);
  });

  it('combines the days with those of the server and sends what it lacks', async () => {
    const better = day('2027-01-01', { finished_at: 5, score: 9, found: ['sakila'] });
    const unsent = day('2027-01-02', { finished_at: 7 });
    const revealedHere = day('2027-01-03', { finished_at: 1, revealed_at: 2 });
    const same = day('2027-01-04', { finished_at: 3 });
    [day('2027-01-01', { finished_at: 4, tries: 3 }), unsent, revealedHere, same].forEach(store);
    api.fetchPlayerSync.mockResolvedValue(
      payload([
        better,
        day('2027-01-03', { finished_at: 9, score: 9, tries: 2 }),
        same,
        day('2027-01-05'),
      ]),
    );

    expect(await useAuthStore.getState().pullAndMerge()).toBe(true);
    expect(readQuickDay('2027-01-01')).toEqual({ ...better, tries: 3 });
    expect(readQuickDay('2027-01-03')).toMatchObject({ score: 9, tries: 2, revealed_at: 2 });
    expect(readQuickDay('2027-01-05')).toEqual(day('2027-01-05'));
    expect(sent().map(({ date }) => date)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
  });

  it('works with a server that does not know Pikakenno', async () => {
    store(day('2027-01-01'));
    api.fetchPlayerSync.mockResolvedValue(payload());
    api.postSyncQuickDay.mockRejectedValue(new Error('404'));
    expect(await useAuthStore.getState().pullAndMerge()).toBe(false);
    expect(readQuickDay('2027-01-01')).toEqual(day('2027-01-01'));
  });

  it('sends its tries when it is paired, and takes those of the other device', async () => {
    store(day('2027-01-01'));
    const theirs = day('2027-01-01', { finished_at: 5 });
    api.postPlayerTransferUse.mockResolvedValue({
      ...payload([theirs]),
      token: 'new',
      player_id: 2,
      session_count: 2,
    });
    await useAuthStore.getState().useTransfer('ticket');
    expect(api.postPlayerTransferUse.mock.lastCall![0]).toMatchObject({
      quick_days: [day('2027-01-01')],
    });
    expect(readQuickDay('2027-01-01')).toEqual(theirs);
  });

  it('does not bring back a try that is deleted while it is being sent', async () => {
    let answer: (value: QuickDay) => void = () => undefined;
    api.postSyncQuickDay.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    store(day('2027-01-01'));
    queueQuickDay('2027-01-01');
    const flushed = flushQuickDays();
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    clearAllLocalProgress();
    answer(day('2027-01-01', { finished_at: 5 }));
    await flushed;
    expect(readQuickDay('2027-01-01')).toBeNull();
  });

  it('sends a day that failed when the connection is back, unless it was deleted', async () => {
    api.postSyncQuickDay.mockRejectedValueOnce(new Error('offline'));
    store(day('2027-01-01', { finished_at: 5 }));
    queueQuickDay('2027-01-01');
    await flushQuickDays();
    expect(sent()).toHaveLength(1);
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(sent()).toHaveLength(2));
    await flushQuickDays();
    expect(sent()).toHaveLength(2);

    api.postSyncQuickDay.mockRejectedValueOnce(new Error('offline'));
    queueQuickDay('2027-01-01');
    await flushQuickDays();
    clearAllLocalProgress();
    const makePlayer = vi.spyOn(useAuthStore.getState(), 'ensurePlayerInitialized');
    window.dispatchEvent(new Event('online'));
    await flushQuickDays();
    expect(sent()).toHaveLength(3);
    expect(makePlayer).not.toHaveBeenCalled();
    makePlayer.mockRestore();
  });

  it('sends a try at once when the page is left, and keeps the running one here', async () => {
    const game: DailyQuickGame = {
      number: 1,
      date: '2027-01-01',
      center: 'a',
      letters: ['a', 'i', 'k', 'l', 's'],
      words: ['aika', 'kala'],
      custom_words: [],
      max_score: 2,
    };
    useQuickGameStore.getState().load(game);
    useQuickGameStore.getState().start();
    for (let i = 0; i < 25; i++) useQuickGameStore.getState().tick(2_000);
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]).toMatchObject({ tries: 1, elapsed_ms: 0, finished_at: null });
    expect(readQuickRun('2027-01-01')).toMatchObject({ found: [], elapsed_ms: 50_000 });
    useQuickGameStore.getState().reset();
    clearAllLocalProgress();
    expect(readQuickRun('2027-01-01')).toBeNull();
  });
});
