import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse } from '../../packages/shared/src/index.js';
import { puzzleStateKey, saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import { buildPuzzle, closeTabs, openTab, stored, storedWordList, type Tab } from './two-tabs.js';

vi.mock('../../packages/web/src/api/client.js', () => ({
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
  postPlayerLogout: vi.fn(async () => undefined),
  postSyncProgress: vi.fn(async () => ({ status: 'synced' })),
}));

const SLOT = 12;
const EARLIER = ['aika', 'kala', 'laki', 'sana'];

/** Every test starts `loadState` and changes something while it is hashing the stored words. */
describe('loadState while other things happen', () => {
  let puzzle: PuzzleResponse;
  let here: Tab;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    window.localStorage.clear();
    saveToStorage(puzzleStateKey(SLOT), {
      foundWords: EARLIER,
      score: 4,
      hintsUnlocked: [],
      elapsedMs: 1000,
      scoreBeforeHints: null,
    });
    puzzle = await buildPuzzle(SLOT);
    here = await openTab(puzzle);
    expect(here.words()).toEqual(EARLIER);
  });

  afterEach(() => {
    closeTabs();
    vi.useRealTimers();
  });

  it('keeps a word and a hint accepted during hashing', async () => {
    let finished = false;
    const loading = here.game
      .getState()
      .loadState()
      .then(() => (finished = true));
    here.game.getState().unlockHint('tier1');
    await here.submit('kana');
    expect(finished).toBe(false);
    await loading;

    expect(here.words()).toEqual(['aika', 'kala', 'kana', 'laki', 'sana']);
    expect(here.game.getState()).toMatchObject({ score: 5, scoreBeforeHints: 4 });
    expect([...here.game.getState().hintsUnlocked]).toEqual(['tier1']);
    expect(storedWordList(SLOT)).toEqual(['aika', 'kala', 'kana', 'laki', 'sana']);
  });

  it('keeps a word another tab saves during hashing, while dropping an invalid one', async () => {
    const there = await openTab(puzzle);
    saveToStorage(puzzleStateKey(SLOT), { ...stored(SLOT)!, foundWords: [...EARLIER, 'kassa'] });

    const loading = here.game.getState().loadState();
    there.game.setState({ foundWords: new Set([...EARLIER, 'lakana']) });
    there.game.getState().saveState();
    await loading;

    expect(storedWordList(SLOT)).toEqual(['aika', 'kala', 'lakana', 'laki', 'sana']);
    expect(here.words()).toEqual(['aika', 'kala', 'lakana', 'laki', 'sana']);
    expect(stored(SLOT)?.score).toBe(10);
  });

  it('stays cleared when another tab deletes progress during hashing', async () => {
    const there = await openTab(puzzle);
    // Make the run want to rewrite the entry: the old snapshot must not come back that way.
    saveToStorage(puzzleStateKey(SLOT), { ...stored(SLOT)!, foundWords: [...EARLIER, 'kassa'] });
    const loading = here.game.getState().loadState();
    await there.clear();
    await loading;

    expect(here.words()).toEqual([]);
    expect(here.game.getState()).toMatchObject({ score: 0, elapsedMs: 0 });
    expect(stored(SLOT)).toBeNull();
  });

  it('loads only what was saved after a clear that happens during hashing', async () => {
    const there = await openTab(puzzle);
    const loading = here.game.getState().loadState();
    await there.clear();
    there.game.setState({ foundWords: new Set(['lakana']) });
    there.game.getState().saveState();
    await loading;

    expect(here.words()).toEqual(['lakana']);
    expect(storedWordList(SLOT)).toEqual(['lakana']);
  });

  it('does not move words between puzzles when the puzzle changes during hashing', async () => {
    const next = await buildPuzzle(SLOT + 1);
    saveToStorage(puzzleStateKey(SLOT), { ...stored(SLOT)!, foundWords: [...EARLIER, 'kassa'] });
    const loading = here.game.getState().loadState();
    await here.game.getState().loadPuzzle(next);
    await here.submit('kana');
    await loading;

    expect(here.words()).toEqual(['kana']);
    expect(storedWordList(SLOT + 1)).toEqual(['kana']);
    expect(storedWordList(SLOT)).toEqual(['aika', 'kala', 'kassa', 'laki', 'sana']);
  });
});
