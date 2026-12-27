import path from 'node:path';
import { fileURLToPath } from 'node:url';
import argon2 from 'argon2';
import type { Kysely } from 'kysely';
import { getHelsinkiDateString } from '@sanakenno/shared';
import { getBlockedWords } from '../features/puzzle/custom-words.queries.js';
import { addDaysToIsoDate, parseIsoDateUtcMs } from '../features/puzzle/puzzle-rotation.js';
import {
  computePuzzle,
  computeVariations,
  DEFAULT_SEED_WORDS,
  getWordlist,
  loadWordlist,
  setWordlist,
} from '../features/puzzle/wordlist.js';
import { checkpointAndDestroyDb, initDb } from './connection.js';
import type { Database } from './schema.js';

interface SeedPuzzle {
  letters: string;
  center: string;
}

/**
 * Seed puzzles in slot order, invented for development and absent from the production rotation.
 * Slots 1-2 are deliberate extremes. The rest match production's usual size: roughly 25-65 words
 * and 1-5 pangrams.
 */
const SEED_PUZZLES: SeedPuzzle[] = [
  { letters: 'a,e,i,k,l,n,s', center: 'a' }, // Extreme: over 400 words
  { letters: 'e,h,i,k,n,o,s', center: 'n' }, // Extreme: no pangrams
  { letters: 'h,i,k,l,p,y,ä', center: 'h' }, // pähkäily
  { letters: 'e,h,m,n,p,t,ä', center: 'm' }, // pehmentää
  { letters: 'i,l,o,p,r,u,ä', center: 'l' }, // populääri
  { letters: 'e,h,k,m,n,o,s', center: 'n' }, // kohmeeseen
  { letters: 'a,e,h,j,l,m,o', center: 'm' }, // ohjelma
  { letters: 'h,i,n,o,p,s,y', center: 'o' }, // hypnoosi
  { letters: 'a,f,i,l,s,t,u', center: 'f' }, // sulfaatti
  { letters: 'e,h,i,k,s,v,y', center: 'v' }, // viehkeys
  { letters: 'e,h,n,o,t,v,y', center: 'n' }, // yhteenveto
  { letters: 'a,e,l,m,s,v,y', center: 'm' }, // levyasema
  { letters: 'a,i,j,l,o,s,v', center: 'j' }, // vallassaolija
  { letters: 'a,f,i,k,o,s,t', center: 'f' }, // sofistiikka
  { letters: 'i,l,m,o,p,s,y', center: 'm' }, // olympismi
  { letters: 'a,h,i,j,l,n,t', center: 'j' }, // hiljattain
  { letters: 'e,h,i,j,m,t,ä', center: 'm' }, // miehittäjä
  { letters: 'e,l,n,s,t,ä,ö', center: 'ö' }, // säännöstellä
  { letters: 'i,m,n,o,r,t,y', center: 'n' }, // torimyynti
  { letters: 'a,f,i,r,s,t,y', center: 'y' }, // fysiatria
  { letters: 'd,h,r,s,y,ä,ö', center: 'ä' }, // hörähdys
];

/**
 * Start the rotation on Monday of the previous week, so a fresh seed opens on slots 8-14 with the
 * extremes in the archive and unplayed days ahead, and reseeding within a week keeps every date.
 */
function resolveSeedEpochDate(today: string): string {
  const daysSinceMonday = (new Date(parseIsoDateUtcMs(today)).getUTCDay() + 6) % 7;
  return addDaysToIsoDate(today, -(7 + daysSinceMonday));
}

/**
 * Seed a development, staging or ephemeral test database with sample Finnish puzzles,
 * combinations, config and an admin. The puzzles are fixed; only the epoch depends on `today`.
 */
export async function seedDatabase(
  db: Kysely<Database>,
  today: string = getHelsinkiDateString(),
): Promise<void> {
  if (getWordlist().size === 0) {
    loadWordlist();
    if (getWordlist().size === 0) {
      setWordlist(DEFAULT_SEED_WORDS);
    }
  }

  const adminCount = await db
    .selectFrom('admins')
    .select((eb) => eb.fn.countAll<number>().as('count'))
    .executeTakeFirstOrThrow();

  if (Number(adminCount.count) === 0) {
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD ?? 'adminpassword123';
    const hash = await argon2.hash(adminPassword);
    await db
      .insertInto('admins')
      .values({
        username: 'admin',
        password_hash: hash,
      })
      .execute();
  }

  const existing = await db
    .selectFrom('puzzles')
    .select((eb) => eb.fn.countAll<number>().as('count'))
    .executeTakeFirstOrThrow();

  if (Number(existing.count) > 0) {
    return;
  }

  const blockedWords = await getBlockedWords(db);

  await db
    .insertInto('puzzles')
    .values(
      SEED_PUZZLES.map(({ letters, center }, index) => {
        const computed = computePuzzle(letters, center, blockedWords);
        return {
          slot: index + 1,
          letters,
          center,
          is_active: 1,
          max_score: computed.max_score,
          word_count: computed.hint_data.word_count,
          pangram_count: computed.hint_data.pangram_count,
          computed_data: JSON.stringify(computed),
        };
      }),
    )
    .execute();

  await db
    .insertInto('combinations')
    .values(
      SEED_PUZZLES.map(({ letters }) => {
        const variations = computeVariations(letters, blockedWords);
        const wordCounts = variations.map((v) => v.word_count);
        const maxScores = variations.map((v) => v.max_score);
        return {
          letters: letters.replaceAll(',', ''),
          total_pangrams: variations[0]!.pangram_count,
          min_word_count: Math.min(...wordCounts),
          max_word_count: Math.max(...wordCounts),
          min_max_score: Math.min(...maxScores),
          max_max_score: Math.max(...maxScores),
          variations: JSON.stringify(
            variations.map(({ pangram_count, ...v }) => ({ ...v, pangrams: pangram_count })),
          ),
          in_rotation: 1,
        };
      }),
    )
    .onConflict((oc) => oc.column('letters').doNothing())
    .execute();

  await db
    .insertInto('config')
    .values({ key: 'epoch_date', value: resolveSeedEpochDate(today) })
    .onConflict((oc) => oc.column('key').doNothing())
    .execute();
}

const isMain =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { db, engine } = await initDb(process.env);
  try {
    await seedDatabase(db);
  } finally {
    await checkpointAndDestroyDb(db, engine);
  }
}
