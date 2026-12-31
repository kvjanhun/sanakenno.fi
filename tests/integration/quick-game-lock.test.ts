import type { AdminQuickGame } from '@sanakenno/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SEED_WORDS,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

const PAST = '2027-01-09';
const TODAY = '2027-01-10';
const NEXT = '2027-01-11';
const LATER = '2027-01-12';
/** Fits the letters of the days but is not in the Kotus list. */
const NEW_WORD = 'kalakala';

describe('Locked Pikakenno days (Spec 131)', () => {
  let harness: TestHarness;
  let headers: Record<string, string>;

  const send = async (path: string, method: string, body?: unknown) => {
    const res = await harness.app.request(`/api/admin${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { affected_quick_games: number };
  };
  /** The words of each day as the admin sees them, which doesn't open or lock any day. */
  const words = async () => {
    const res = await harness.app.request(`/api/admin/quick-games?start=${PAST}&days=4`, {
      headers,
    });
    const { games } = (await res.json()) as { games: AdminQuickGame[] };
    return Object.fromEntries(games.map((game) => [game.date, game.words]));
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${TODAY}T10:00:00Z`));
    loadWordlist();
    harness = await createTestHarness();
    await harness.seed();
    const session = await signInAdmin(harness.db);
    headers = {
      Cookie: session.sessionCookie,
      'X-CSRF-Token': session.csrfToken,
      'Content-Type': 'application/json',
    };
    await harness.db.deleteFrom('quick_games').execute();
    await harness.db
      .insertInto('quick_games')
      .values([
        { date: PAST, letters: 'a,i,k,l,s', center: 'a' },
        { date: TODAY, letters: 'a,k,l,o,s', center: 'a' },
        { date: NEXT, letters: 'a,k,l,s,u', center: 'a' },
        // Has the letters of the words but another center
        { date: LATER, letters: 'a,e,k,l,s', center: 'e' },
      ])
      .execute();
  });
  afterEach(async () => {
    vi.useRealTimers();
    setWordlist(DEFAULT_SEED_WORDS);
    await harness.destroy();
  });

  it('blocks and unblocks a word only in coming days', async () => {
    const before = await words();
    for (const day of [PAST, TODAY, NEXT]) expect(before[day]).toContain('kala');

    expect((await send('/block', 'POST', { word: 'kala' })).affected_quick_games).toBe(1);
    const blocked = await words();
    expect(blocked[PAST]).toEqual(before[PAST]);
    expect(blocked[TODAY]).toEqual(before[TODAY]);
    expect(blocked[NEXT]).toEqual(before[NEXT]!.filter((word) => word !== 'kala'));

    const row = await harness.db
      .selectFrom('blocked_words')
      .select('id')
      .where('word', '=', 'kala')
      .executeTakeFirstOrThrow();
    expect((await send(`/block/${row.id}`, 'DELETE')).affected_quick_games).toBe(1);
    expect(await words()).toEqual(before);
  });

  it('keeps a word out of a day that began while the word was blocked', async () => {
    await send('/block', 'POST', { word: 'kala' });
    vi.setSystemTime(new Date(`${NEXT}T10:00:00Z`));
    const row = await harness.db
      .selectFrom('blocked_words')
      .select('id')
      .where('word', '=', 'kala')
      .executeTakeFirstOrThrow();
    expect((await send(`/block/${row.id}`, 'DELETE')).affected_quick_games).toBe(0);
    expect((await words())[NEXT]).not.toContain('kala');
  });

  it('accepts a word only to coming days, and undoing or rejecting takes it from them', async () => {
    const before = await words();
    const decide = (decision: string) => send('/word-review', 'POST', { word: NEW_WORD, decision });

    expect((await decide('accepted')).affected_quick_games).toBe(1);
    const accepted = await words();
    expect(accepted[PAST]).toEqual(before[PAST]);
    expect(accepted[TODAY]).toEqual(before[TODAY]);
    expect(accepted[NEXT]).toContain(NEW_WORD);

    const undo = () => send(`/word-review/decisions/${NEW_WORD}`, 'DELETE');
    expect((await undo()).affected_quick_games).toBe(1);
    expect(await words()).toEqual(before);

    // A day that begins with the word keeps it
    await decide('accepted');
    vi.setSystemTime(new Date(`${NEXT}T10:00:00Z`));
    expect((await decide('rejected')).affected_quick_games).toBe(0);
    expect((await words())[NEXT]).toEqual(accepted[NEXT]);
  });

  it('keeps an accepted word in a day that began before the decision was undone', async () => {
    await send('/word-review', 'POST', { word: NEW_WORD, decision: 'accepted' });
    vi.setSystemTime(new Date(`${NEXT}T10:00:00Z`));
    const undone = await send(`/word-review/decisions/${NEW_WORD}`, 'DELETE');
    expect(undone.affected_quick_games).toBe(0);
    expect((await words())[NEXT]).toContain(NEW_WORD);
  });
});
