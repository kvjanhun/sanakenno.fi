import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  recalcScore,
  STATS_STORAGE_KEY,
  type PlayerStats,
  type PuzzleResponse,
} from '../../packages/shared/src/index.js';
import {
  loadFromStorage,
  puzzleStateKey,
  saveToStorage,
} from '../../packages/web/src/features/gameplay/storage.js';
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

const api = vi.hoisted(() => ({ postFailedGuess: vi.fn(), postWordFind: vi.fn() }));

vi.mock('../../packages/web/src/api/client.js', () => ({
  ...api,
  postAchievement: vi.fn(),
  postSyncProgress: vi.fn(async () => ({ status: 'synced' })),
}));

const SLOT = 7;

function statsRecord() {
  return loadFromStorage<PlayerStats>(STATS_STORAGE_KEY)?.records.find(
    (r) => r.puzzle_number === SLOT,
  );
}

describe('two tabs open on the same puzzle', () => {
  let puzzle: PuzzleResponse;
  let here: Tab;
  let there: Tab;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.clearAllMocks();
    window.localStorage.clear();
    puzzle = await buildPuzzle(SLOT);
    here = await openTab(puzzle);
    there = await openTab(puzzle);
  });

  afterEach(() => {
    closeTabs();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps the other tab’s word when this tab’s timer saves', async () => {
    await here.submit('kala');
    await there.submit('kana');
    here.game.getState().tickTimer(20_000);

    expect(storedWordList(SLOT)).toEqual(['kala', 'kana']);
    expect(stored(SLOT)).toMatchObject({ score: 2, elapsedMs: 20_000 });

    there.game.getState().tickTimer(5_000);
    expect(stored(SLOT)?.elapsedMs).toBe(20_000);
  });

  it('keeps the other tab’s words and hints when this tab finds a word', async () => {
    await there.submit('kana');
    there.game.getState().unlockHint('tier1');
    await here.submit('lakana');

    expect(storedWordList(SLOT)).toEqual(['kana', 'lakana']);
    expect(stored(SLOT)).toMatchObject({ score: 7, hintsUnlocked: ['tier1'], scoreBeforeHints: 1 });
    expect(here.words()).toEqual(['kana', 'lakana']);

    const reloaded = await openTab(puzzle);
    expect(reloaded.words()).toEqual(['kana', 'lakana']);
    expect([...reloaded.game.getState().hintsUnlocked]).toEqual(['tier1']);
  });

  it('counts the words of both tabs in the stats record', async () => {
    await here.submit('kala');
    await there.submit('kana');
    await here.submit('kansallinen');

    expect(statsRecord()).toMatchObject({
      words_found: 3,
      best_score: 20,
      longest_word: 'kansallinen',
      pangrams_found: 1,
      best_no_hint_score: 20,
      is_daily: true,
    });
  });

  it('shows the other tab’s word on a storage event without disturbing play', async () => {
    await here.submit('kala');
    here.type('kan');
    here.ui.getState().setHintsHidden(false);
    here.ui.setState({ message: '', celebration: null });
    const { timerEpoch, elapsedMs } = here.game.getState();

    await there.submit('kansallinen');
    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();

    expect(here.words()).toEqual(['kala', 'kansallinen']);
    expect(here.game.getState()).toMatchObject({
      score: 19,
      currentWord: 'kan',
      timerEpoch,
      elapsedMs,
    });
    expect(here.ui.getState()).toMatchObject({
      hintsHidden: false,
      message: '',
      celebration: null,
    });
  });

  it.each([
    ['the page becomes visible', () => document.dispatchEvent(new Event('visibilitychange'))],
    [
      'the page returns from the back/forward cache',
      () => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
    ],
  ])('catches up on a missed event when %s', async (_name, show) => {
    await there.submit('kana');
    expect(here.words()).toEqual([]);
    show();
    await settle();
    expect(here.words()).toEqual(['kana']);
  });

  it('changes and writes nothing on an event without news or for another puzzle', async () => {
    await here.submit('kala');
    saveToStorage(puzzleStateKey(8), { foundWords: ['kana'], score: 1, hintsUnlocked: ['tier1'] });
    const before = here.game.getState();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();
    expect(here.game.getState()).toBe(before);

    await there.submit('kana');
    const writes = () => setItem.mock.calls.filter(([key]) => key === puzzleStateKey(SLOT)).length;
    const writesBefore = writes();
    fireStorageEvent(puzzleStateKey(8));
    await settle();
    expect(here.game.getState()).toBe(before);

    // Absorbing real news never writes the slot key either, so tabs cannot answer each other forever.
    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();
    expect(here.words()).toEqual(['kala', 'kana']);
    expect(writes()).toBe(writesBefore);
  });

  it('says "Löysit jo tämän!" for a word the other tab found, without scoring or reporting it', async () => {
    await there.submit('kana');
    vi.clearAllMocks();
    await here.submit('kana');

    expect(here.ui.getState().message).toBe('Löysit jo tämän!');
    expect(here.game.getState()).toMatchObject({ score: 1, currentWord: 'kana' });
    expect(here.words()).toEqual(['kana']);
    expect(api.postWordFind).not.toHaveBeenCalled();
    expect(api.postFailedGuess).not.toHaveBeenCalled();
  });

  it('recognises a word that the other tab saves while this tab is still checking it', async () => {
    here.type('kana');
    const submission = here.game.getState().submitWord();
    saveToStorage(puzzleStateKey(SLOT), {
      foundWords: ['kana'],
      score: 1,
      hintsUnlocked: [],
      elapsedMs: 0,
      scoreBeforeHints: null,
    });
    await submission;
    await settle();

    expect(here.ui.getState().message).toBe('Löysit jo tämän!');
    expect(here.game.getState().score).toBe(1);
    expect(api.postWordFind).not.toHaveBeenCalled();
  });

  it('scores once and stays silent on a double Enter', async () => {
    here.type('kana');
    const { submitWord } = here.game.getState();
    await Promise.all([submitWord(), submitWord()]);

    expect(here.game.getState().score).toBe(1);
    expect(here.ui.getState().message).toBe('+1');
    expect(here.ui.getState().wordRejected).toBe(false);
    expect(api.postWordFind).toHaveBeenCalledTimes(1);
  });

  it('never absorbs a stored word that is not in the puzzle', async () => {
    saveToStorage(puzzleStateKey(SLOT), {
      foundWords: ['kassa', 'kana'],
      score: 6,
      hintsUnlocked: [],
      elapsedMs: 0,
      scoreBeforeHints: null,
    });
    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();
    expect(here.words()).toEqual(['kana']);
    expect(here.game.getState().score).toBe(1);

    await here.submit('kassa');
    expect(here.ui.getState().message).toBe('Ei sanakirjassa');
    expect(here.words()).toEqual(['kana']);
  });

  it('does not raise best_no_hint_score when a hint and later words are absorbed together', async () => {
    await there.submit('kana');
    there.game.getState().unlockHint('tier1');
    await there.submit('lakana');
    window.localStorage.removeItem(STATS_STORAGE_KEY);

    fireStorageEvent(puzzleStateKey(SLOT));
    await settle();

    expect(here.game.getState()).toMatchObject({ score: 7, scoreBeforeHints: 1 });
    expect(statsRecord()).toMatchObject({
      best_score: 7,
      best_no_hint_score: 1,
      hints_used: 1,
      words_found: 2,
    });
    expect(recalcScore(here.words(), new Set(puzzle.letters))).toBe(7);
  });
});
