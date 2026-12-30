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

describe('Syncing the first tries of Pikakenno (Spec 109)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('sanakenno_auth_token', JSON.stringify('token'));
    api.fetchPlayerSync.mockReset();
    api.postSyncQuickDay
      .mockReset()
      .mockImplementation(async (_: string, value: QuickDay) => value);
  });

  it('takes the tries that count from the server and sends the ones it lacks', async () => {
    const finishedElsewhere = day('2027-01-01', { finished_at: 5, found: ['kala'] });
    const furtherElsewhere = day('2027-01-02', { elapsed_ms: 50_000 });
    const unsent = day('2027-01-03', { finished_at: 7 });
    const endedFirstHere = day('2027-01-04', { finished_at: 1 });
    const same = day('2027-01-05', { finished_at: 3 });
    [
      day('2027-01-01', { elapsed_ms: 60_000 }),
      day('2027-01-02'),
      unsent,
      endedFirstHere,
      same,
    ].forEach(store);
    api.fetchPlayerSync.mockResolvedValue(
      payload([
        finishedElsewhere,
        furtherElsewhere,
        day('2027-01-04', { finished_at: 2, score: 9 }),
        same,
        day('2027-01-06'),
      ]),
    );

    expect(await useAuthStore.getState().pullAndMerge()).toBe(true);
    expect(readQuickDay('2027-01-01')).toEqual(finishedElsewhere);
    expect(readQuickDay('2027-01-02')).toEqual(furtherElsewhere);
    expect(readQuickDay('2027-01-04')).toEqual(endedFirstHere);
    expect(readQuickDay('2027-01-06')).toEqual(day('2027-01-06'));
    expect(sent()).toEqual([unsent, endedFirstHere]);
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

  it('sends the time of a running try at once when the page is left', async () => {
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
    await flushQuickDays();
    api.postSyncQuickDay.mockClear();
    for (let i = 0; i < 25; i++) useQuickGameStore.getState().tick(2_000);
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]).toMatchObject({ elapsed_ms: 50_000, finished_at: null });
    useQuickGameStore.getState().reset();
  });
});
