import { describe, expect, it } from 'vitest';
import { buildPangramQualityLookup } from '../../packages/server/src/features/admin-suggestions/pangram-quality.js';

// Anagram-like stand-ins that all use exactly the letters a, e, i, k, l, n, s
const KEY = 'aeiklns';
const [A, B, C] = ['kansallinen', 'kaislanne', 'sinelakka'];

function grade(ratings: Record<string, number>, sensitive: string[] = [], blocked: string[] = []) {
  return buildPangramQualityLookup({ ratings, sensitive }, blocked)(KEY);
}

describe('Pangram quality from word ratings', () => {
  it('is good with a well-known pangram and at most half weak ones', () => {
    expect(grade({ [A]: 4 })).toEqual({ grade: 'good', bestRating: 4 });
    expect(grade({ [A]: 5, [B]: 1 })).toEqual({ grade: 'good', bestRating: 5 });
    expect(grade({ [A]: 5, [B]: 1, [C]: 2 }).grade).toBe('ok');
  });

  it('is ok when the best pangram is recognizable and risky when all are weak', () => {
    expect(grade({ [A]: 3, [B]: 1, [C]: 1 }).grade).toBe('ok');
    expect(grade({ [A]: 2, [B]: 1 }).grade).toBe('risky');
  });

  it('is risky with a sensitive pangram until that word is blocked', () => {
    expect(grade({ [A]: 5, [B]: 4 }, [B]).grade).toBe('risky');
    expect(grade({ [A]: 5, [B]: 4 }, [B], [B]).grade).toBe('good');
  });

  it('ignores blocked pangrams in any spelling and is unreviewed when none is left', () => {
    expect(grade({ [A]: 5, [B]: 1 }, [], [A]).grade).toBe('risky');
    expect(grade({ [A]: 5 }, [], ['Kansal-linen']).grade).toBe('unreviewed');
    expect(grade({}).grade).toBe('unreviewed');
  });
});
