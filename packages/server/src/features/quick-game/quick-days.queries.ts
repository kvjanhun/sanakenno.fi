import {
  countQuickPangrams,
  mergeQuickDays,
  QUICK_GAME_MAX_TRIES,
  quickGameTotalMs,
  recalcScore,
  type AdminQuickStatsDay,
  type QuickDay,
} from '@sanakenno/shared';
import { sql, type Kysely } from 'kysely';
import type { Database, PlayerQuickDaysTable } from '../../db/schema.js';
import { chunkArray, parseStringArray } from '../player-sync/player-sync-bulk.queries.js';
import { parseComputedPuzzleData } from '../puzzle/wordlist-helpers.js';
import { dayNumber, getFirstQuickGameDate, getReachedQuickGame } from './quick-game.queries.js';

const UPSERT_CHUNK_SIZE = 50;
const DATE_CHUNK_SIZE = 500;

/** What is needed to check a run of a day. */
export interface QuickGameFacts {
  letters: string[];
  words: Set<string>;
  maxScore: number;
}

/** The games of the given dates that have arrived. Read before a transaction, as it may write. */
export async function loadQuickGameFacts(
  db: Kysely<Database>,
  dates: readonly string[],
  today: string,
): Promise<Map<string, QuickGameFacts>> {
  const facts = new Map<string, QuickGameFacts>();
  const add = (date: string, letters: string, data: { words: string[]; max_score: number }) =>
    facts.set(date, {
      letters: letters.split(','),
      words: new Set(data.words),
      maxScore: data.max_score,
    });
  const arrived = [...new Set(dates)].filter((date) => date <= today);
  for (const chunk of chunkArray(arrived, DATE_CHUNK_SIZE)) {
    const rows = await db
      .selectFrom('quick_games')
      .select(['date', 'letters', 'computed_data'])
      .where('date', 'in', chunk)
      .execute();
    for (const row of rows) {
      const data = parseComputedPuzzleData(row.computed_data);
      if (data) {
        add(row.date, row.letters, data);
        continue;
      }
      // Nobody has opened this day yet, so its words are stored now
      const game = await getReachedQuickGame(db, row.date, today);
      if (game) add(row.date, game.letters, game.data);
    }
  }
  return facts;
}

/** A day as the server accepts it: real words, their score, and no more time than they give. */
function sanitizeQuickDay(day: QuickDay, facts: QuickGameFacts, nowMs: number): QuickDay {
  const finishedAt = day.finished_at === null ? null : Math.min(day.finished_at, nowMs);
  const found =
    finishedAt === null ? [] : [...new Set(day.found)].filter((word) => facts.words.has(word));
  const elapsedMs =
    finishedAt === null ? 0 : Math.min(day.elapsed_ms, quickGameTotalMs(found, facts.letters));
  const allWords = finishedAt === null ? [] : [...facts.words];
  /** What the day's runs may have had: at least what the best one has, and at most the whole game. */
  const most = (claimed: number, best: number, limit: number) =>
    Math.max(best, Math.min(claimed, limit));
  return {
    ...day,
    tries: Math.min(day.tries, QUICK_GAME_MAX_TRIES),
    found,
    score: recalcScore(found, facts.letters),
    max_score: facts.maxScore,
    word_count: facts.words.size,
    elapsed_ms: elapsedMs,
    // A game can't be played before its day
    played_on: day.played_on < day.date ? day.date : day.played_on,
    finished_at: finishedAt,
    // Needs a finished run, but another device may have ended the best one after the reveal
    revealed_at:
      finishedAt === null || day.revealed_at === null ? null : Math.min(day.revealed_at, nowMs),
    most_words: most(day.most_words, found.length, allWords.length),
    most_pangrams: most(day.most_pangrams, countQuickPangrams(found), countQuickPangrams(allWords)),
    longest_ms:
      finishedAt === null
        ? 0
        : most(day.longest_ms, elapsedMs, quickGameTotalMs(allWords, facts.letters)),
  };
}

type QuickDayRow = Pick<
  PlayerQuickDaysTable,
  | 'date'
  | 'found_words'
  | 'score'
  | 'max_score'
  | 'word_count'
  | 'elapsed_ms'
  | 'played_on'
  | 'finished_at'
  | 'tries'
  | 'revealed_at'
  | 'most_words'
  | 'most_pangrams'
  | 'longest_ms'
>;

const toQuickDay = (row: QuickDayRow, first: string | null): QuickDay => ({
  date: row.date,
  number: dayNumber(first ?? row.date, row.date),
  found: parseStringArray(row.found_words),
  score: Number(row.score),
  max_score: Number(row.max_score),
  word_count: Number(row.word_count),
  elapsed_ms: Number(row.elapsed_ms),
  played_on: row.played_on,
  finished_at: row.finished_at === null ? null : Number(row.finished_at),
  tries: Number(row.tries),
  revealed_at: row.revealed_at === null ? null : Number(row.revealed_at),
  most_words: Number(row.most_words),
  most_pangrams: Number(row.most_pangrams),
  longest_ms: Number(row.longest_ms),
});

/** All the played days of a player. */
export async function fetchQuickDays(db: Kysely<Database>, playerId: number): Promise<QuickDay[]> {
  const rows = await db
    .selectFrom('player_quick_days')
    .selectAll()
    .where('player_id', '=', playerId)
    .orderBy('date', 'asc')
    .execute();
  if (rows.length === 0) return [];
  const first = await getFirstQuickGameDate(db);
  return rows.map((row) => toQuickDay(row, first));
}

/** Merge days into the player's saved ones. Days without a game are left out. */
export async function mergePlayerQuickDays(
  db: Kysely<Database>,
  playerId: number,
  incoming: readonly QuickDay[],
  facts: ReadonlyMap<string, QuickGameFacts>,
): Promise<QuickDay[]> {
  const known = incoming.filter((day) => facts.has(day.date));
  if (known.length === 0) return [];
  const days = new Map((await fetchQuickDays(db, playerId)).map((day) => [day.date, day]));
  const first = await getFirstQuickGameDate(db);
  const nowMs = Date.now();
  const merged = new Map<string, QuickDay>();
  for (const day of known) {
    const checked = {
      ...sanitizeQuickDay(day, facts.get(day.date)!, nowMs),
      number: dayNumber(first ?? day.date, day.date),
    };
    const saved = days.get(day.date);
    const winner = saved ? mergeQuickDays(saved, checked) : checked;
    days.set(day.date, winner);
    merged.set(day.date, winner);
  }
  for (const chunk of chunkArray([...merged.values()], UPSERT_CHUNK_SIZE)) {
    await db
      .insertInto('player_quick_days')
      .values(
        chunk.map((day) => ({
          player_id: playerId,
          date: day.date,
          found_words: JSON.stringify(day.found),
          score: day.score,
          max_score: day.max_score,
          word_count: day.word_count,
          elapsed_ms: day.elapsed_ms,
          played_on: day.played_on,
          finished_at: day.finished_at,
          tries: day.tries,
          revealed_at: day.revealed_at,
          most_words: day.most_words,
          most_pangrams: day.most_pangrams,
          longest_ms: day.longest_ms,
        })),
      )
      .onConflict((oc) =>
        oc.columns(['player_id', 'date']).doUpdateSet((eb) => ({
          found_words: eb.ref('excluded.found_words'),
          score: eb.ref('excluded.score'),
          max_score: eb.ref('excluded.max_score'),
          word_count: eb.ref('excluded.word_count'),
          elapsed_ms: eb.ref('excluded.elapsed_ms'),
          played_on: eb.ref('excluded.played_on'),
          finished_at: eb.ref('excluded.finished_at'),
          tries: eb.ref('excluded.tries'),
          revealed_at: eb.ref('excluded.revealed_at'),
          most_words: eb.ref('excluded.most_words'),
          most_pangrams: eb.ref('excluded.most_pangrams'),
          longest_ms: eb.ref('excluded.longest_ms'),
          updated_at: sql<string>`datetime('now')`,
        })),
      )
      .execute();
  }
  return [...merged.values()];
}

/** How the players did on each day from `start` on, the latest day first. */
export async function getQuickGameStats(
  db: Kysely<Database>,
  start: string,
): Promise<AdminQuickStatsDay[]> {
  const finished = sql`finished_at IS NOT NULL`;
  const [rows, first] = await Promise.all([
    db
      .selectFrom('player_quick_days')
      .select([
        'date',
        sql<number>`COUNT(*)`.as('started'),
        sql<number>`SUM(${finished})`.as('finished'),
        sql<number>`SUM(${finished} AND max_score > 0 AND score >= max_score)`.as('full'),
        sql<number | null>`AVG(CASE WHEN ${finished} AND max_score > 0
          THEN score * 100.0 / max_score END)`.as('average_result'),
        sql<number | null>`AVG(CASE WHEN ${finished}
          THEN json_array_length(found_words) END)`.as('average_words'),
        sql<number | null>`AVG(CASE WHEN ${finished} THEN elapsed_ms END)`.as('average_ms'),
        sql<number | null>`AVG(CASE WHEN ${finished} THEN tries END)`.as('average_tries'),
      ])
      .where('date', '>=', start)
      .groupBy('date')
      .orderBy('date', 'desc')
      .execute(),
    getFirstQuickGameDate(db),
  ]);
  return rows.map((row) => ({
    date: row.date,
    number: dayNumber(first ?? row.date, row.date),
    started: Number(row.started),
    finished: Number(row.finished),
    full: Number(row.full),
    average_result: Number(row.average_result ?? 0),
    average_words: Number(row.average_words ?? 0),
    average_ms: Number(row.average_ms ?? 0),
    average_tries: Number(row.average_tries ?? 0),
  }));
}
