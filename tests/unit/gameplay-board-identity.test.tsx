// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getHelsinkiDateString,
  STATS_STORAGE_KEY,
  type PlayerStats,
  type PuzzleResponse,
} from '../../packages/shared/src/index.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import { puzzleStateKey, saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { skipWelcome } from '../skip-welcome.js';

const mockPuzzleGet = vi.fn();

vi.mock('../../packages/web/src/api/client.js', () => ({
  apiClient: {
    api: {
      puzzle: {
        $get: (args?: { query: { date: string } }) => mockPuzzleGet(args?.query.date ?? 'today'),
      },
    },
  },
  fetchPlayerMe: vi.fn(async () => null),
  fetchPlayerSync: vi.fn(async () => null),
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
  postSyncProgress: vi.fn(async () => ({ status: 'synced' })),
}));

const ARCHIVE_DATE = '2026-01-15';
const TODAY_SLOT = 1;
const ARCHIVE_SLOT = 2;

let todayPuzzle: PuzzleResponse;
let archivePuzzle: PuzzleResponse;

async function makePuzzle(slot: number, display: number, date: string): Promise<PuzzleResponse> {
  return {
    puzzle_number: slot,
    display_number: display,
    total_puzzles: 10,
    date,
    center: 'a',
    letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
    word_hashes: [await hashWord('kana'), await hashWord('kala'), await hashWord('sana')],
    max_score: 100,
    hint_data: {
      word_count: 3,
      pangram_count: 0,
      by_letter: { k: 2, s: 1 },
      by_length: { '4': 3 },
      by_pair: {},
    },
  };
}

const ok = (puzzle: PuzzleResponse) => ({ ok: true, status: 200, json: async () => puzzle });

function deferred() {
  let resolve!: (value: ReturnType<typeof ok>) => void;
  const promise = new Promise<ReturnType<typeof ok>>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/** Answer each request by its requested date; `today` is the request without a date. */
function serve(responses: Record<string, () => Promise<unknown>>) {
  mockPuzzleGet.mockImplementation((key: string) => responses[key]!());
}

const succeed = (puzzle: PuzzleResponse) => async () => ok(puzzle);
const offline = () => Promise.reject(new TypeError('Failed to fetch'));

function renderGameplay(): QueryClient {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <GameplayView />
    </QueryClientProvider>,
  );
  return queryClient;
}

function viewDate(date: string | null) {
  act(() => useUiStore.getState().setViewingPuzzleDate(date));
}

function typeWord(word: string) {
  for (const key of word) fireEvent.keyDown(window, { key });
  fireEvent.keyDown(window, { key: 'Enter' });
}

const board = () => screen.queryByRole('group', { name: /Kirjainkenno/i });
const header = () => screen.getByTestId('puzzle-header');

async function expectBoard(display: number) {
  await waitFor(() => {
    expect(board()).toBeInTheDocument();
    expect(header()).toHaveTextContent(String(display));
  });
}

describe('The board always belongs to the requested puzzle', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockPuzzleGet.mockReset();
    window.localStorage.clear();
    skipWelcome();
    useGameStore.getState().reset();
    useUiStore.setState({ viewingPuzzleDate: null });
    useAuthStore.setState({
      initialize: vi.fn().mockResolvedValue(undefined),
      pullAndMerge: vi.fn().mockResolvedValue(false),
      flushPendingSync: vi.fn().mockResolvedValue(undefined),
    } as unknown as Partial<ReturnType<typeof useAuthStore.getState>>);
    todayPuzzle = await makePuzzle(TODAY_SLOT, 101, getHelsinkiDateString());
    archivePuzzle = await makePuzzle(ARCHIVE_SLOT, 42, ARCHIVE_DATE);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hides today's board and ignores typing while an archive day is loading", async () => {
    serve({ today: succeed(todayPuzzle), [ARCHIVE_DATE]: () => deferred().promise });
    renderGameplay();
    await expectBoard(101);
    typeWord('kana');
    await screen.findByText('kana');
    const statsBefore = window.localStorage.getItem(STATS_STORAGE_KEY);

    viewDate(ARCHIVE_DATE);

    expect(screen.getByText('Ladataan...')).toBeInTheDocument();
    expect(board()).not.toBeInTheDocument();
    expect(header()).not.toHaveTextContent('101');
    typeWord('kala');
    await act(async () => {});
    expect(useGameStore.getState().currentWord).toBe('');
    expect([...useGameStore.getState().foundWords]).toEqual(['kana']);
    expect(window.localStorage.getItem(STATS_STORAGE_KEY)).toBe(statsBefore);
  });

  it("offers a retry when an archive day fails, and the back arrow restores today's board", async () => {
    serve({ today: succeed(todayPuzzle), [ARCHIVE_DATE]: offline });
    renderGameplay();
    await expectBoard(101);
    typeWord('kana');
    await screen.findByText('kana');

    viewDate(ARCHIVE_DATE);
    expect(await screen.findByRole('alert')).toHaveTextContent('Lataus epäonnistui.');
    expect(board()).not.toBeInTheDocument();
    expect(screen.queryByText('kana')).not.toBeInTheDocument();
    expect(screen.queryByText('Ladataan...')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tähän päivään' }));
    await expectBoard(101);
    await screen.findByText('kana');
    typeWord('kala');
    await screen.findByText('kala');

    const stats = JSON.parse(window.localStorage.getItem(STATS_STORAGE_KEY)!) as PlayerStats;
    expect(stats.records).toHaveLength(1);
    expect(stats.records[0]).toMatchObject({
      puzzle_number: TODAY_SLOT,
      date: getHelsinkiDateString(),
      is_daily: true,
      words_found: 2,
    });
  });

  it('shows the archive board once a retry succeeds', async () => {
    serve({ today: succeed(todayPuzzle), [ARCHIVE_DATE]: offline });
    renderGameplay();
    await expectBoard(101);
    viewDate(ARCHIVE_DATE);
    const retry = await screen.findByRole('button', { name: 'Yritä uudelleen' });

    serve({ [ARCHIVE_DATE]: succeed(archivePuzzle) });
    fireEvent.click(retry);

    await expectBoard(42);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("does not show an archive board under today while today's puzzle is still pending", async () => {
    saveToStorage(puzzleStateKey(ARCHIVE_SLOT), {
      foundWords: ['sana'],
      score: 1,
      hintsUnlocked: [],
      scoreBeforeHints: null,
    });
    useUiStore.setState({ viewingPuzzleDate: ARCHIVE_DATE });
    serve({ today: () => deferred().promise, [ARCHIVE_DATE]: succeed(archivePuzzle) });
    renderGameplay();
    await expectBoard(42);
    await screen.findByText('sana');

    viewDate(null);

    expect(screen.getByText('Ladataan...')).toBeInTheDocument();
    expect(board()).not.toBeInTheDocument();
    expect(screen.queryByText('sana')).not.toBeInTheDocument();
    expect(header()).not.toHaveTextContent('42');
  });

  it('keeps the archive board when a late today response arrives and midnight passes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-04-01T20:59:55.000Z'));
    const lateToday = deferred();
    serve({ today: () => lateToday.promise, [ARCHIVE_DATE]: succeed(archivePuzzle) });
    renderGameplay();
    viewDate(ARCHIVE_DATE);
    await expectBoard(42);

    await act(async () => lateToday.resolve(ok(await makePuzzle(TODAY_SLOT, 101, '2026-04-01'))));
    vi.setSystemTime(new Date('2026-04-01T21:00:05.000Z'));
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expectBoard(42);
    expect(screen.queryByText('Ladataan...')).not.toBeInTheDocument();
    expect(useGameStore.getState().puzzle?.puzzle_number).toBe(ARCHIVE_SLOT);
    expect(mockPuzzleGet).toHaveBeenCalledTimes(2);
  });

  it('keeps the loaded board when a background refetch of it fails', async () => {
    serve({ today: succeed(todayPuzzle) });
    const queryClient = renderGameplay();
    await expectBoard(101);

    serve({ today: offline });
    window.localStorage.clear();
    skipWelcome();
    await act(() => queryClient.refetchQueries({ queryKey: ['puzzle', 'today'] }));

    await waitFor(() => {
      expect(queryClient.getQueryState(['puzzle', 'today'])?.status).toBe('error');
    });
    expect(board()).toBeInTheDocument();
    expect(header()).toHaveTextContent('101');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
