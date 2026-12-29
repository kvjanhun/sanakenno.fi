import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuickGame } from '@sanakenno/shared';
import {
  DEFAULT_SEED_WORDS,
  getWordlist,
  loadWordlist,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';

/** Different words made of only a, i, k, l and s, enough for one game. */
const combinations = (count: number): string[] => {
  const letters = ['a', 'i', 'k', 'l', 's'];
  const words: string[] = [];
  for (let n = 0; words.length < count; n += 1) {
    const word = [0, 1, 2, 3].map((i) => letters[Math.floor(n / 5 ** i) % 5]).join('');
    words.push(`${word}aikls`);
  }
  return words;
};

describe('GET /api/supporter/quick-game (Spec 106)', () => {
  let harness: TestHarness;
  let ip = 0;
  const request = (address = `10.0.0.${(ip += 1)}`) =>
    harness.app.request('/api/supporter/quick-game', { headers: { 'x-forwarded-for': address } });

  beforeEach(async () => {
    vi.stubEnv('SUPPORTER_PREVIEW', 'true');
    vi.stubEnv('APP_ENV', '');
    harness = await createTestHarness();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    setWordlist(DEFAULT_SEED_WORDS);
    await harness.destroy();
  });

  it('makes games of the right size whose words follow the rules', async () => {
    loadWordlist();
    for (let i = 0; i < 25; i += 1) {
      const res = await request();
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      const { center, letters, words, custom_words } = (await res.json()) as QuickGame;
      expect(new Set(letters).size).toBe(5);
      expect(letters).toContain(center);
      expect(words.length).toBeGreaterThanOrEqual(20);
      expect(words.length).toBeLessThanOrEqual(45);
      expect(words.some((word) => letters.every((letter) => word.includes(letter)))).toBe(true);
      for (const word of words) {
        expect(word.length).toBeGreaterThanOrEqual(4);
        expect(word).toContain(center);
        expect([...word].every((letter) => letters.includes(letter))).toBe(true);
        expect(getWordlist().has(word)).toBe(true);
      }
      expect(custom_words).toEqual([]);
    }
  });

  it('uses accepted words, but neither blocked nor bonus words', async () => {
    const words = combinations(30);
    setWordlist(words);
    await harness.db.insertInto('blocked_words').values({ word: words[0]! }).execute();
    await harness.db
      .insertInto('word_decisions')
      .values([
        { word: 'aiklsaa', decision: 'accepted' },
        { word: 'aiklssss', decision: 'bonus' },
      ])
      .execute();

    const game = (await (await request()).json()) as QuickGame;
    expect(game.words).toHaveLength(30);
    expect(game.words).not.toContain(words[0]);
    expect(game.words).not.toContain('aiklssss');
    expect(game.custom_words).toEqual(['aiklsaa']);
  });

  it('is refused when locked, when asked too often and when no game can be made', async () => {
    setWordlist(['kissa', 'talo']);
    expect((await request()).status).toBe(503);

    setWordlist(combinations(30));
    const statuses = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await request('10.1.1.1')).status);
    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses[30]).toBe(429);

    vi.stubEnv('SUPPORTER_PREVIEW', '');
    expect((await request()).status).toBe(403);
  });
});
