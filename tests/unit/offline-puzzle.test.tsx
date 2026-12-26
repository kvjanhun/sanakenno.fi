import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getHelsinkiDateString,
  type ArchiveResponse,
  type PuzzleResponse,
  type PuzzleWordsResponse,
} from '../../packages/shared/src/index.js';
import { hashWord } from '../../packages/web/src/features/gameplay/hash.js';
import {
  loadCachedPuzzleResponse,
  getRawStorage,
  PUZZLE_CACHE_STORAGE_KEY,
  puzzleStateKey,
  revealedKey,
  saveCachedPuzzleResponse,
  saveToStorage,
} from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { usePuzzleQuery } from '../../packages/web/src/features/gameplay/usePuzzleQuery.js';
import { ArchiveModal } from '../../packages/web/src/features/modals/ArchiveModal.js';
import { PuzzleWordsModal } from '../../packages/web/src/features/modals/PuzzleWordsModal.js';

async function makePuzzle(slot = 42): Promise<PuzzleResponse> {
  return {
    puzzle_number: slot,
    display_number: 10,
    total_puzzles: 50,
    center: 'a',
    letters: ['k', 'e', 'i', 'l', 'n', 'o', 's'],
    word_hashes: [await hashWord('kissa'), await hashWord('kana')],
    max_score: 20,
    date: getHelsinkiDateString(),
    hint_data: {
      word_count: 2,
      pangram_count: 0,
      by_letter: { k: 2 },
      by_length: { '4': 1, '5': 1 },
      by_pair: { ka: 1, ki: 1 },
    },
  };
}

function PuzzleHarness({ date = null }: { date?: string | null }) {
  const { data, isError } = usePuzzleQuery(date);
  const foundWords = useGameStore((s) => s.foundWords);
  const score = useGameStore((s) => s.score);

  if (isError && !data) {
    return <div>Lataus epäonnistui.</div>;
  }
  if (!data) {
    return <div>Ladataan...</div>;
  }

  return (
    <div>
      <div data-testid="puzzle-num">{data.puzzle_number}</div>
      <div data-testid="score">{score}</div>
      <div data-testid="words">{Array.from(foundWords).join(',')}</div>
    </div>
  );
}

describe('Offline puzzle cache & hydration', () => {
  const originalOnLineDescriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useGameStore.setState({
      puzzle: null,
      foundWords: new Set(),
      score: 0,
      hintsUnlocked: new Set(),
      scoreBeforeHints: null,
      elapsedMs: 0,
    });
  });

  afterEach(() => {
    if (originalOnLineDescriptor) {
      Object.defineProperty(Navigator.prototype, 'onLine', originalOnLineDescriptor);
    }
  });

  it('bounds cached PuzzleResponse history to at most 7 entries', async () => {
    const sample = await makePuzzle(1);
    vi.useFakeTimers();
    for (let i = 1; i <= 9; i++) {
      vi.setSystemTime(new Date(1_700_000_000_000 + i * 1000));
      saveCachedPuzzleResponse(`2026-04-0${i}`, { ...sample, puzzle_number: i });
    }
    vi.useRealTimers();

    const raw = JSON.parse(localStorage.getItem(PUZZLE_CACHE_STORAGE_KEY) || '{}') as Record<
      string,
      unknown
    >;
    expect(Object.keys(raw)).toHaveLength(7);
    expect(loadCachedPuzzleResponse('2026-04-01')).toBeNull();
    expect(loadCachedPuzzleResponse('2026-04-02')).toBeNull();
    expect(loadCachedPuzzleResponse('2026-04-09')?.puzzle_number).toBe(9);
  });

  it('caches fetched puzzle and restores foundWords/score while offline without error UI', async () => {
    const puzzle = await makePuzzle(42);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(puzzle), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const onlineClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const firstRender = render(
      <QueryClientProvider client={onlineClient}>
        <PuzzleHarness />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('puzzle-num')).toHaveTextContent('42');
    });
    expect(loadCachedPuzzleResponse(getHelsinkiDateString())?.puzzle_number).toBe(42);

    // Save local progress for slot 42
    saveToStorage(puzzleStateKey(42), {
      foundWords: ['kissa'],
      score: 5,
      hintsUnlocked: [],
      startedAt: 1000,
      totalPausedMs: 0,
      scoreBeforeHints: 5,
    });
    firstRender.unmount();

    // Reset memory state and go offline cleanly
    useGameStore.setState({
      puzzle: null,
      foundWords: new Set(),
      score: 0,
    });
    Object.defineProperty(Navigator.prototype, 'onLine', {
      configurable: true,
      get: () => false,
    });
    fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const offlineClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={offlineClient}>
        <PuzzleHarness />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('puzzle-num')).toHaveTextContent('42');
      expect(screen.getByTestId('score')).toHaveTextContent('5');
      expect(screen.getByTestId('words')).toHaveTextContent('kissa');
    });
    expect(screen.queryByText('Lataus epäonnistui.')).not.toBeInTheDocument();
  });
});

describe('Archive and answer list offline', () => {
  const archive: ArchiveResponse = [
    {
      date: '2026-04-01',
      puzzle_number: 5,
      display_number: 1,
      letters: ['n', 'e', 'h', 'i', 'k', 'o', 's'],
      center: 'n',
      is_today: false,
      max_score: 80,
      word_count: 2,
    },
  ];
  const answers: PuzzleWordsResponse = {
    puzzle_number: 5,
    display_number: 1,
    center: 'n',
    letters: ['e', 'h', 'i', 'k', 'o', 's'],
    words: ['koko', 'nenä'],
    max_score: 80,
  };

  const archiveModal = (show = true) => (
    <ArchiveModal
      show={show}
      onClose={() => {}}
      onSelectPuzzle={() => {}}
      onRevealAnswers={() => {}}
      currentPuzzleNumber={null}
    />
  );
  const answerList = (show = true) => (
    <PuzzleWordsModal show={show} onClose={() => {}} puzzleNumber={5} displayNumber={1} />
  );

  /** Takes the query layer offline or online and makes `fetch` behave to match. */
  function setNetwork(online: boolean) {
    onlineManager.setOnline(online);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (!online) throw new TypeError('Failed to fetch');
      const body = String(input).includes('/words') ? answers : archive;
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
  }

  function renderModal(modal: (show?: boolean) => React.JSX.Element) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrap = (show: boolean) => (
      <QueryClientProvider client={client}>{modal(show)}</QueryClientProvider>
    );
    const view = render(wrap(true));
    return { client, setShow: (show: boolean) => view.rerender(wrap(show)) };
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    vi.restoreAllMocks();
  });

  it('says the archive failed to load, not that it is empty, and loads it on reconnect', async () => {
    setNetwork(false);
    renderModal(archiveModal);

    expect(await screen.findByText('Arkiston lataus epäonnistui.')).toBeInTheDocument();
    expect(screen.queryByText('Ei arkistoituja kennoja.')).not.toBeInTheDocument();

    act(() => setNetwork(true));

    expect(await screen.findByTestId('archive-entry-1')).toBeInTheDocument();
    expect(screen.queryByText('Arkiston lataus epäonnistui.')).not.toBeInTheDocument();
  });

  it('shows an answer list error without counts or marking the puzzle revealed', async () => {
    setNetwork(false);
    renderModal(answerList);

    expect(await screen.findByText('Sanalistaa ei voitu ladata.')).toBeInTheDocument();
    expect(screen.queryByText(/löydetty/)).not.toBeInTheDocument();
    expect(screen.queryByText('Ei sanoja.')).not.toBeInTheDocument();
    expect(getRawStorage(revealedKey(5))).toBeNull();

    act(() => setNetwork(true));

    expect(await screen.findByText('0/2 löydetty')).toBeInTheDocument();
    expect(getRawStorage(revealedKey(5))).toBe('true');
  });

  it.each([
    ['archive', archiveModal, () => screen.queryByTestId('archive-entry-1'), ['archive', 'all']],
    ['answer list', answerList, () => screen.queryByText('0/2 löydetty'), ['puzzle-words', 5]],
  ] as const)(
    'keeps the loaded %s when reopening it offline fails to refresh',
    async (_name, modal, loadedContent, queryKey) => {
      setNetwork(true);
      const { client, setShow } = renderModal(modal);
      await waitFor(() => expect(loadedContent()).toBeInTheDocument());

      setShow(false);
      setNetwork(false);
      setShow(true);

      await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe('error'));
      expect(loadedContent()).toBeInTheDocument();
      expect(screen.queryByText(/epäonnistui|ei voitu ladata/)).not.toBeInTheDocument();
    },
  );
});
