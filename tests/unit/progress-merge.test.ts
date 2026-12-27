import { describe, expect, it } from 'vitest';
import { recalcScore } from '../../packages/shared/src/index.js';
import { mergePuzzleProgress } from '../../packages/web/src/features/gameplay/progress-merge.js';
import type { PersistedPuzzleState } from '../../packages/web/src/features/gameplay/storage.js';

const LETTERS = new Set(['a', 'e', 'i', 'k', 'l', 'n', 's']);

function saved(overrides: Partial<PersistedPuzzleState> = {}): PersistedPuzzleState {
  return {
    foundWords: ['kana'],
    score: 1,
    hintsUnlocked: [],
    elapsedMs: 1000,
    scoreBeforeHints: null,
    ...overrides,
  };
}

function memory(overrides: Partial<Parameters<typeof mergePuzzleProgress>[1]> = {}) {
  return {
    foundWords: ['kala'],
    hintsUnlocked: [] as string[],
    scoreBeforeHints: null,
    elapsedMs: 0,
    ...overrides,
  };
}

describe('mergePuzzleProgress', () => {
  it('keeps the words of both sides, stored ones first, and scores exactly the merged words', () => {
    const merged = mergePuzzleProgress(
      saved({ foundWords: ['lakana', 'kana'], score: 999 }),
      memory({ foundWords: ['kana', 'kansallinen'] }),
      LETTERS,
    );
    expect(merged.foundWords).toEqual(['lakana', 'kana', 'kansallinen']);
    // 6 letters + a 4-letter word + 11 letters with the pangram bonus
    expect(merged.score).toBe(6 + 1 + 18);
    expect(merged.score).toBe(recalcScore(merged.foundWords, LETTERS));
  });

  it('keeps the visible hints of both sides and drops unknown hint ids', () => {
    const merged = mergePuzzleProgress(
      saved({ hintsUnlocked: ['tier2', 'grid'], scoreBeforeHints: 1 }),
      memory({ hintsUnlocked: ['tier1', 'nonsense'], scoreBeforeHints: 0 }),
      LETTERS,
    );
    expect(merged.hintsUnlocked).toEqual(['tier1', 'tier2']);
  });

  it.each([
    ['no hints on either side', [], 5, [], 7, null],
    ['hints only stored', ['tier1'], 5, [], 7, 5],
    ['hints only in memory', [], 5, ['tier1'], 7, 7],
    ['hints on both sides', ['tier1'], 5, ['tier2'], 7, 7],
    ['an unknown stored hint', ['grid'], 9, ['tier1'], 7, 7],
    ['a hint without a recorded score', ['tier1'], null, [], 7, null],
  ])('resolves scoreBeforeHints with %s', (_name, hintsA, scoreA, hintsB, scoreB, expected) => {
    const merged = mergePuzzleProgress(
      saved({ hintsUnlocked: hintsA, scoreBeforeHints: scoreA }),
      memory({ hintsUnlocked: hintsB, scoreBeforeHints: scoreB }),
      LETTERS,
    );
    expect(merged.scoreBeforeHints).toBe(expected);
  });

  it('takes the larger elapsed time, from either side', () => {
    expect(mergePuzzleProgress(saved(), memory({ elapsedMs: 400 }), LETTERS).elapsedMs).toBe(1000);
    expect(mergePuzzleProgress(saved(), memory({ elapsedMs: 2000 }), LETTERS).elapsedMs).toBe(2000);
  });

  it('reads the play time of a legacy entry and drops its legacy fields', () => {
    const merged = mergePuzzleProgress(
      saved({
        elapsedMs: undefined,
        startedAt: 10_000,
        totalPausedMs: 1_000,
        lastActiveAt: 71_000,
      }),
      memory({ elapsedMs: 5_000 }),
      LETTERS,
    );
    expect(merged).toEqual({
      foundWords: ['kana', 'kala'],
      score: 2,
      hintsUnlocked: [],
      elapsedMs: 60_000,
      scoreBeforeHints: null,
    });
  });

  it('treats a missing entry and missing or malformed lists as empty', () => {
    const own = { foundWords: ['kala'], score: 1, hintsUnlocked: [], scoreBeforeHints: null };
    expect(mergePuzzleProgress(null, memory(), LETTERS)).toEqual({ ...own, elapsedMs: 0 });
    const malformed = { foundWords: 'kana', elapsedMs: 3 } as unknown as PersistedPuzzleState;
    expect(mergePuzzleProgress(malformed, memory(), LETTERS)).toEqual({ ...own, elapsedMs: 3 });
  });
});
