import { normalizeWord } from '@sanakenno/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import { getBonusWordlist } from './bonus-wordlist.js';

/**
 * Return all blocked words from the database.
 */
export async function getBlockedWords(db: Kysely<Database>): Promise<string[]> {
  const rows = await db.selectFrom('blocked_words').select('word').orderBy('word', 'asc').execute();
  return rows.map((r) => r.word);
}

/**
 * Return all admin-accepted custom words from `word_decisions`.
 * Executes in a single round-trip and gracefully returns `[]` if the table has not been migrated yet.
 */
export async function getAcceptedCustomWords(db: Kysely<Database>): Promise<string[]> {
  try {
    const rows = await db
      .selectFrom('word_decisions')
      .select('word')
      .where('decision', '=', 'accepted')
      .orderBy('word', 'asc')
      .execute();

    return rows.map((r) => r.word);
  } catch (err: unknown) {
    if (err instanceof Error && /no such table:.*word_decisions/i.test(err.message)) {
      return [];
    }
    throw err;
  }
}

/**
 * Return the words that only supporters can find: the bundled bonus wordlist merged with
 * curator `'bonus'` decisions, minus curator `'rejected'` decisions.
 */
export async function getBonusWords(db: Kysely<Database>): Promise<string[]> {
  const rows = await db
    .selectFrom('word_decisions')
    .select(['word', 'decision'])
    .where('decision', 'in', ['bonus', 'rejected'])
    .orderBy('word', 'asc')
    .execute();

  const words = new Set<string>(getBonusWordlist());
  for (const row of rows) {
    const normalized = normalizeWord(row.word);
    if (!normalized) continue;
    if (row.decision === 'bonus') {
      words.add(normalized);
    } else if (row.decision === 'rejected') {
      words.delete(normalized);
    }
  }
  return Array.from(words).sort();
}

/**
 * Load blocked words and accepted custom words in a single parallel wave.
 */
export async function getWordlistsConfig(
  db: Kysely<Database>,
): Promise<{ blockedWords: string[]; extraWords: string[] }> {
  const [blockedWords, extraWords] = await Promise.all([
    getBlockedWords(db),
    getAcceptedCustomWords(db),
  ]);
  return { blockedWords, extraWords };
}
