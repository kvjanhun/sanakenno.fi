import { getHelsinkiDateString, type ExtraWordsSync } from '@sanakenno/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setBonusWordlist } from '../../packages/server/src/features/puzzle/bonus-wordlist.js';
import {
  computePuzzle,
  DEFAULT_SEED_WORDS,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';

const LETTERS = 'a,e,i,k,l,n,s';
type Entry = ExtraWordsSync['puzzles'][number];
const entry = (words: string[], slot = 1): Entry => ({
  game: 'sanakenno',
  puzzle_number: slot,
  words,
});

describe('Extra words sync (Spec 110)', () => {
  let harness: TestHarness;

  beforeEach(async () => {
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
    vi.stubEnv('APP_ENV', '');
    harness = await createTestHarness();
    setWordlist(DEFAULT_SEED_WORDS);
    setBonusWordlist([]);
    // Slot 1 is today's puzzle, slot 2 is in the future and slot 3 has been removed
    await harness.db
      .insertInto('puzzles')
      .values(
        [1, 2, 3].map((slot) => ({
          slot,
          letters: LETTERS,
          center: 'a',
          is_active: slot === 3 ? 0 : 1,
          computed_data: JSON.stringify(computePuzzle(LETTERS, 'a')),
        })),
      )
      .execute();
    await harness.db
      .insertInto('config')
      .values({ key: 'epoch_date', value: getHelsinkiDateString() })
      .execute();
    await harness.db
      .insertInto('word_decisions')
      .values(
        ['alasi', 'kansaliike', 'silli', 'kaura'].map((word) => ({
          word,
          decision: 'bonus' as const,
        })),
      )
      .execute();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    setBonusWordlist([]);
    await harness.destroy();
  });

  const newPlayer = async () => {
    const res = await harness.app.request('/api/player/auth/init', { method: 'POST' });
    return ((await res.json()) as { token: string }).token;
  };
  const send = (token: string, puzzles: unknown) =>
    harness.app.request('/api/player/sync/extra-words', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ puzzles }),
    });
  const sync = async (token: string, puzzles: Entry[] = []) => {
    const res = await send(token, puzzles);
    expect(res.status).toBe(200);
    return ((await res.json()) as ExtraWordsSync).puzzles;
  };

  it('merges the words of two devices and keeps players apart', async () => {
    const token = await newPlayer();
    const other = await newPlayer();
    expect(await sync(token, [entry(['alasi'])])).toEqual([entry(['alasi'])]);
    // The other device has not seen the first word
    const [merged] = await sync(token, [entry(['kansaliike'])]);
    expect(new Set(merged!.words)).toEqual(new Set(['alasi', 'kansaliike']));
    expect(await sync(token, [entry(['alasi', 'alasi'])])).toEqual([merged]);
    expect(await sync(token)).toEqual([merged]);
    expect(await sync(other)).toEqual([]);
  });

  it('saves only extra words of a puzzle that has been reached', async () => {
    const token = await newPlayer();
    const saved = await sync(token, [
      // The puzzle's own word, an unknown word, one without the center letter, one with other letters
      entry(['kana', 'nakki', 'silli', 'kaura', 'alasi']),
      entry(['alasi'], 2),
      entry(['alasi'], 3),
      entry(['alasi'], 99),
    ]);
    expect(saved).toEqual([entry(['alasi'])]);
  });

  it('keeps a saved word when its decision changes, but takes no new ones', async () => {
    const token = await newPlayer();
    const other = await newPlayer();
    await sync(token, [entry(['alasi'])]);
    await harness.db.deleteFrom('word_decisions').where('word', '=', 'alasi').execute();
    expect(await sync(token, [entry(['alasi', 'kansaliike'])])).toEqual([
      { ...entry([]), words: expect.arrayContaining(['alasi', 'kansaliike']) },
    ]);
    expect(await sync(other, [entry(['alasi'])])).toEqual([]);
  });

  it('leaves the normal sync as it is', async () => {
    const token = await newPlayer();
    const pull = async () => {
      const res = await harness.app.request('/api/player/sync', {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.json();
    };
    const before = await pull();
    await sync(token, [entry(['alasi'])]);
    expect(await pull()).toEqual(before);
  });

  it('refuses signed-out, malformed and locked requests', async () => {
    const token = await newPlayer();
    expect((await send('x', [entry(['alasi'])])).status).toBe(401);
    expect((await send(token, [{ ...entry(['alasi']), game: 'muu' }])).status).toBe(400);
    expect((await send(token, [{ ...entry(['alasi']), puzzle_number: -1 }])).status).toBe(400);
    vi.stubEnv('SUPPORTER_PREVIEW', '');
    expect((await send(token, [entry(['alasi'])])).status).toBe(403);
    expect(await harness.db.selectFrom('player_extra_words').selectAll().execute()).toEqual([]);
  });

  it('accepts bundled bonus words in sync unless blocked or rejected', async () => {
    setBonusWordlist(['leiska', 'kalis', 'siina']);
    await harness.db.insertInto('blocked_words').values({ word: 'kalis' }).execute();
    await harness.db
      .insertInto('word_decisions')
      .values({ word: 'siina', decision: 'rejected' })
      .execute();

    const token = await newPlayer();
    expect(await sync(token, [entry(['leiska', 'kalis', 'siina'])])).toEqual([entry(['leiska'])]);
  });
});
