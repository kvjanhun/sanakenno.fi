import argon2 from 'argon2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdminUser } from '../../packages/server/src/features/admin-auth/admin-auth.queries.js';
import { resetLoginRateLimit } from '../../packages/server/src/features/admin-auth/admin-auth.routes.js';
import {
  computePuzzle,
  DEFAULT_SEED_WORDS,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness } from '../../packages/server/src/testing.js';

const race = vi.hoisted(() => ({
  afterWordListRead: null as null | (() => Promise<void>),
}));

// Lets a test run a concurrent admin request between the recompute's reads and its writes.
vi.mock(
  '../../packages/server/src/features/puzzle/custom-words.queries.js',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../packages/server/src/features/puzzle/custom-words.queries.js')
      >();
    return {
      ...original,
      getAcceptedCustomWords: async (
        ...args: Parameters<typeof original.getAcceptedCustomWords>
      ) => {
        const words = await original.getAcceptedCustomWords(...args);
        const hook = race.afterWordListRead;
        race.afterWordListRead = null;
        await hook?.();
        return words;
      },
    };
  },
);

const PUZZLES = [
  { slot: 1, letters: 'a,e,i,k,l,n,s', center: 'a' },
  { slot: 2, letters: 'a,e,i,k,l,n,s', center: 'k' },
];

describe('Recompute races after blocking a word', () => {
  let harness: Awaited<ReturnType<typeof createTestHarness>>;
  let headers: Record<string, string>;

  beforeEach(async () => {
    resetLoginRateLimit();
    race.afterWordListRead = null;
    harness = await createTestHarness();
    setWordlist(DEFAULT_SEED_WORDS);
    await createAdminUser(harness.db, 'admin', await argon2.hash('race-secret'));

    // Epoch far in the future keeps both slots unfrozen.
    await harness.db
      .insertInto('config')
      .values({ key: 'epoch_date', value: '2099-01-01' })
      .execute();
    await harness.db
      .insertInto('puzzles')
      .values(
        PUZZLES.map((p) => ({
          ...p,
          is_active: 1,
          computed_data: JSON.stringify(computePuzzle(p.letters, p.center)),
        })),
      )
      .execute();

    const login = await harness.client.api.auth.login.$post({
      json: { username: 'admin', password: 'race-secret' },
    });
    expect(login.status).toBe(200);
    headers = {
      Cookie: login.headers.get('set-cookie')?.split(';')[0] ?? '',
      'X-CSRF-Token': ((await login.json()) as { csrfToken: string }).csrfToken,
    };
  });

  afterEach(async () => {
    race.afterWordListRead = null;
    resetLoginRateLimit();
    await harness.destroy();
  });

  function block(word: string) {
    return harness.client.api.admin.block.$post({ json: { word } }, { headers });
  }

  async function readPuzzles() {
    const rows = await harness.db
      .selectFrom('puzzles')
      .select(['slot', 'letters', 'center', 'computed_data'])
      .orderBy('slot', 'asc')
      .execute();
    return rows.map((row) => ({
      ...row,
      data: JSON.parse(row.computed_data ?? '{}') as ReturnType<typeof computePuzzle>,
    }));
  }

  it('keeps a word blocked by an overlapping request out of the puzzles', async () => {
    race.afterWordListRead = async () => {
      expect((await block('sanka')).status).toBe(200);
    };

    const res = await block('kana');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ affected_puzzles: 2 });

    for (const puzzle of await readPuzzles()) {
      expect(puzzle.data.words, `slot ${puzzle.slot}`).not.toContain('kana');
      expect(puzzle.data.words, `slot ${puzzle.slot}`).not.toContain('sanka');
    }
  });

  it('computes from the current letters when slots are swapped during the recompute', async () => {
    race.afterWordListRead = async () => {
      const swap = await harness.client.api.admin.puzzle.swap.$post(
        { json: { slotA: 1, slotB: 2 } },
        { headers },
      );
      expect(swap.status).toBe(200);
    };

    expect((await block('kana')).status).toBe(200);

    const puzzles = await readPuzzles();
    expect(puzzles.map((p) => p.center)).toEqual(['k', 'a']);
    for (const puzzle of puzzles) {
      const expected = computePuzzle(puzzle.letters, puzzle.center, ['kana']);
      expect(puzzle.data.words, `slot ${puzzle.slot}`).toEqual(expected.words);
    }
  });

  it('repairs stale puzzles when an already blocked word is blocked again', async () => {
    // The state left behind when the recompute failed after the block had committed.
    await harness.db.insertInto('blocked_words').values({ word: 'kana' }).execute();
    expect((await readPuzzles())[0]?.data.words).toContain('kana');

    const res = await block('kana');
    expect(res.status).toBe(409);

    for (const puzzle of await readPuzzles()) {
      expect(puzzle.data.words, `slot ${puzzle.slot}`).not.toContain('kana');
    }
  });
});
