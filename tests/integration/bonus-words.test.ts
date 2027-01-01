import { getHelsinkiDateString } from '@sanakenno/shared';
import { sql } from 'kysely';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runMigrationsAsync } from '../../packages/server/src/db/async-migrations.js';
import { setBonusWordlist } from '../../packages/server/src/features/puzzle/bonus-wordlist.js';
import {
  computePuzzle,
  DEFAULT_SEED_WORDS,
  hashWord,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

const LETTERS = 'a,e,i,k,l,n,s';

describe('Supporter bonus words (Spec 105)', () => {
  let harness: TestHarness;
  let headers: Record<string, string>;

  beforeEach(async () => {
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
    vi.stubEnv('APP_ENV', '');
    harness = await createTestHarness();
    setWordlist(DEFAULT_SEED_WORDS);
    setBonusWordlist([]);
    const computed = JSON.stringify(computePuzzle(LETTERS, 'a'));
    // Slot 1 is today's frozen puzzle and slot 2 is in the future
    await harness.db
      .insertInto('puzzles')
      .values(
        [1, 2].map((slot) => ({
          slot,
          letters: LETTERS,
          center: 'a',
          is_active: 1,
          computed_data: computed,
        })),
      )
      .execute();
    await harness.db
      .insertInto('config')
      .values({ key: 'epoch_date', value: getHelsinkiDateString() })
      .execute();
    const { sessionCookie, csrfToken } = await signInAdmin(harness.db);
    headers = {
      Cookie: sessionCookie,
      'X-CSRF-Token': csrfToken,
      'Content-Type': 'application/json',
    };
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    setBonusWordlist([]);
    await harness.destroy();
  });

  const decide = (word: string, decision: string) =>
    harness.app.request('/api/admin/word-review', {
      method: 'POST',
      headers,
      body: JSON.stringify({ word, decision }),
    });
  const bonusHashes = async (slot = 1) => {
    const res = await harness.app.request(`/api/supporter/bonus-words/${slot}`);
    expect(res.status).toBe(200);
    return ((await res.json()) as { word_hashes: string[] }).word_hashes;
  };
  const computedData = async () =>
    (await harness.db.selectFrom('puzzles').select('computed_data').orderBy('slot').execute()).map(
      (row) => row.computed_data!,
    );

  it('adds a bonus word to a frozen puzzle without changing any puzzle', async () => {
    const before = await computedData();
    expect((await decide('alasi', 'bonus')).status).toBe(200);
    // Lacks the center letter, or needs a letter that the puzzle does not have
    expect((await decide('silli', 'bonus')).status).toBe(200);
    expect((await decide('kaura', 'bonus')).status).toBe(200);

    expect(await bonusHashes()).toEqual([hashWord('alasi')]);
    expect(await computedData()).toEqual(before);

    const puzzle = await (await harness.app.request('/api/puzzle/1')).text();
    expect(puzzle).not.toContain(hashWord('alasi'));
    const log = await harness.db.selectFrom('admin_log').select('action').execute();
    expect(log.map((row) => row.action)).toContain('word_bonus');
  });

  it('refuses Kotus and blocked words, and leaves out words that a puzzle already has', async () => {
    expect((await decide('kana', 'bonus')).status).toBe(400);
    await harness.db.insertInto('blocked_words').values({ word: 'estetty' }).execute();
    expect((await decide('estetty', 'bonus')).status).toBe(400);

    // Free for everyone first: the future puzzle has it, and moving it to bonus takes it out
    await decide('alasi', 'accepted');
    expect((await computedData())[1]).toContain('alasi');
    expect(await bonusHashes()).toEqual([]);
    await decide('alasi', 'bonus');
    expect((await computedData())[1]).not.toContain('alasi');
    expect(await bonusHashes()).toEqual([hashWord('alasi')]);

    // A frozen puzzle that kept the word as its own does not offer it twice
    const computed = computePuzzle(LETTERS, 'a');
    await harness.db
      .updateTable('puzzles')
      .set({
        computed_data: JSON.stringify({
          ...computed,
          words: [...computed.words, 'alasi'],
          word_hashes: [...computed.word_hashes, hashWord('alasi')],
        }),
      })
      .where('slot', '=', 1)
      .execute();
    expect(await bonusHashes()).toEqual([]);
  });

  it('drops the bonus decision when the word is blocked', async () => {
    await decide('alasi', 'bonus');
    const res = await harness.app.request('/api/admin/block', {
      method: 'POST',
      headers,
      body: JSON.stringify({ word: 'alasi' }),
    });
    expect(res.ok).toBe(true);
    expect(await harness.db.selectFrom('word_decisions').selectAll().execute()).toEqual([]);
    expect(await bonusHashes()).toEqual([]);
  });

  it('is locked unless the environment opens it, and refuses future and bad numbers', async () => {
    await decide('alasi', 'bonus');
    const status = async (path: string) => (await harness.app.request(path)).status;
    const unlocked = async () => (await harness.app.request('/api/supporter')).json();

    expect(await unlocked()).toEqual({
      unlocked: true,
      quick_game: true,
      themes_locked: false,
      checkout_available: false,
      supporter_since: null,
    });
    expect(await status('/api/supporter/bonus-words/2')).toBe(403);
    expect(await status('/api/supporter/bonus-words/99')).toBe(404);
    expect(await status('/api/supporter/bonus-words/1x')).toBe(400);

    vi.stubEnv('SUPPORTER_PREVIEW', '');
    expect(await unlocked()).toEqual({
      unlocked: false,
      quick_game: true,
      themes_locked: false,
      checkout_available: false,
      supporter_since: null,
    });
    expect(await status('/api/supporter/bonus-words/1')).toBe(403);
    // Spec 111: a switch of its own, which never locks out a supporter
    vi.stubEnv('THEME_LOCK', 'true');
    expect(await unlocked()).toEqual({
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: false,
      supporter_since: null,
    });
    // Staging shows the games as players get them, without the supporter features
    vi.stubEnv('APP_ENV', 'staging');
    expect(await unlocked()).toEqual({
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: false,
      supporter_since: null,
    });
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
    expect(await unlocked()).toEqual({
      unlocked: true,
      quick_game: true,
      themes_locked: false,
      checkout_available: false,
      supporter_since: null,
    });
  });

  it('migration 0017 keeps earlier decisions and then allows bonus words', async () => {
    for (const statement of [
      `DROP TABLE word_decisions`,
      `CREATE TABLE word_decisions (
        word       TEXT PRIMARY KEY,
        decision   TEXT NOT NULL CHECK (decision IN ('accepted', 'rejected')),
        decided_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `INSERT INTO word_decisions VALUES
        ('dodo', 'accepted', '2026-12-01 10:00:00'), ('kalske', 'rejected', '2026-12-02 10:00:00')`,
      `DELETE FROM schema_migrations WHERE version = '0017-word-decisions-bonus'`,
    ]) {
      await sql.raw(statement).execute(harness.db);
    }
    expect((await decide('alasi', 'bonus')).ok).toBe(false);

    await runMigrationsAsync(harness.db);
    expect(
      await harness.db.selectFrom('word_decisions').selectAll().orderBy('word').execute(),
    ).toEqual([
      { word: 'dodo', decision: 'accepted', decided_at: '2026-12-01 10:00:00' },
      { word: 'kalske', decision: 'rejected', decided_at: '2026-12-02 10:00:00' },
    ]);
    expect((await decide('alasi', 'bonus')).status).toBe(200);
  });

  it('merges bundled bonus words with DB decisions, honors blocks/rejections/promotions, and skips them in review queue', async () => {
    setBonusWordlist(['alasi', 'silli', 'kaura']);
    const before = await computedData();

    // Bundled formable bonus word appears without any word_decisions row and leaves computed_data untouched
    expect(await bonusHashes()).toEqual([hashWord('alasi')]);
    expect(await computedData()).toEqual(before);

    // Merges cleanly with DB decision='bonus' words
    expect((await decide('kansaliike', 'bonus')).status).toBe(200);
    expect(new Set(await bonusHashes())).toEqual(
      new Set([hashWord('alasi'), hashWord('kansaliike')]),
    );

    // Refuses duplicate decision='bonus' for a word already in the bundled bonus list
    const dupBonus = await decide('alasi', 'bonus');
    expect(dupBonus.status).toBe(400);
    expect(((await dupBonus.json()) as { error: string }).error).toContain('lisäsanalistasta');

    // Review queue skips bundled bonus words even if players guessed them
    await harness.db
      .insertInto('failed_guesses')
      .values([
        { word: 'alasi', puzzle_date: '2026-12-01', count: 50 },
        { word: 'kalske', puzzle_date: '2026-12-01', count: 5 },
      ])
      .execute();
    const nextRes = await harness.app.request('/api/admin/word-review/next', { headers });
    expect(nextRes.status).toBe(200);
    const nextBody = (await nextRes.json()) as {
      candidate: { word: string } | null;
      remaining_count: number;
    };
    expect(nextBody.candidate?.word).toBe('kalske');
    expect(nextBody.remaining_count).toBe(1);

    // Rejecting a bundled bonus word suppresses it
    expect((await decide('alasi', 'rejected')).status).toBe(200);
    expect(await bonusHashes()).toEqual([hashWord('kansaliike')]);

    // Clearing the rejection restores it, and blocking suppresses it too
    expect(
      (
        await harness.app.request('/api/admin/word-review/decisions/alasi', {
          method: 'DELETE',
          headers,
        })
      ).status,
    ).toBe(200);
    expect(new Set(await bonusHashes())).toEqual(
      new Set([hashWord('alasi'), hashWord('kansaliike')]),
    );
    expect(
      (
        await harness.app.request('/api/admin/block', {
          method: 'POST',
          headers,
          body: JSON.stringify({ word: 'alasi' }),
        })
      ).status,
    ).toBe(200);
    expect(await bonusHashes()).toEqual([hashWord('kansaliike')]);

    // Promoting a bundled bonus word to 'accepted' adds it to unfrozen future puzzles and stops offering it twice
    await harness.db.deleteFrom('blocked_words').where('word', '=', 'alasi').execute();
    expect((await decide('alasi', 'accepted')).status).toBe(200);
    expect((await computedData())[1]).toContain('alasi');
    expect(await bonusHashes(1)).toEqual([hashWord('alasi'), hashWord('kansaliike')]);
    // Shift epoch so slot 2 (with promoted 'alasi') is today: it is not double-offered as bonus
    await harness.db
      .updateTable('config')
      .set({
        value: getHelsinkiDateString(new Date(Date.now() - 86_400_000)),
      })
      .where('key', '=', 'epoch_date')
      .execute();
    expect(await bonusHashes(2)).toEqual([hashWord('kansaliike')]);
  });
});
