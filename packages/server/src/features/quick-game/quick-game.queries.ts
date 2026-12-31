import { sql, type Kysely } from 'kysely';
import { runImmediateTransactionWithRetry } from '../../db/connection.js';
import { runSingleWriteWithRetry } from '../../db/retry.js';
import type { Database } from '../../db/schema.js';
import { getWordlistsConfig } from '../puzzle/custom-words.queries.js';
import {
  addDaysToIsoDate,
  computePuzzleSlotForDate,
  parseIsoDateUtcMs,
} from '../puzzle/puzzle-rotation.js';
import { getEpochDate } from '../puzzle/puzzle.queries.js';
import { isWordFormableByPuzzle } from '../puzzle/puzzle-freeze.queries.js';
import { computePuzzle, MIN_WORD_LENGTH, type PuzzleData } from '../puzzle/wordlist.js';
import { parseComputedPuzzleData } from '../puzzle/wordlist-helpers.js';
import { BASE_QUICK_GAMES } from './quick-game-base.js';
import { drawQuickGame, isSuitable, type QuickGameLetters } from './quick-game-generator.js';

/** How many days ahead the calendar is filled. */
const DAYS_AHEAD = 50;
/** The most that the admin can ask for. */
const MAX_DAYS_AHEAD = 60;

export interface QuickGameDay extends QuickGameLetters {
  date: string;
  number: number;
  data: Pick<PuzzleData, 'words' | 'max_score' | 'hint_data'>;
}

/** The day of game #0, so that 1 January 2027 is #1. */
const DAY_ZERO = '2026-12-31';

/** The number of a day's game, whatever day the calendar was first filled on. */
export const dayNumber = (date: string): number =>
  Math.round((parseIsoDateUtcMs(date) - parseIsoDateUtcMs(DAY_ZERO)) / 86_400_000);

/** Letters of the main game on any date. */
export async function getMainLettersByDate(
  db: Kysely<Database>,
): Promise<(date: string) => string[]> {
  const puzzles = await db
    .selectFrom('puzzles')
    .select(['slot', 'letters'])
    .where('is_active', '=', 1)
    .orderBy('slot', 'asc')
    .execute();
  const epoch = await getEpochDate(db);
  const slots = puzzles.map((p) => Number(p.slot));
  const lettersBySlot = new Map(puzzles.map((p) => [Number(p.slot), p.letters]));
  return (date) => {
    const slot = computePuzzleSlotForDate(slots, epoch, date);
    const letters = slot === null ? undefined : lettersBySlot.get(slot);
    return letters ? letters.split(',').map((l) => l.trim().toLowerCase()) : [];
  };
}

async function getReplacedLetters(db: Kysely<Database>): Promise<Set<string>> {
  const rows = await db.selectFrom('quick_games_replaced').select('letters').execute();
  return new Set(rows.map((row) => row.letters));
}

/** Letters of the curated games, which a drawn game leaves for the calendar to use. */
const baseLetters = BASE_QUICK_GAMES.map((game) => game.letters);

/**
 * Give every day from the last filled one to `lastDate` a game: the first unused curated one that
 * suits the day, or a drawn one. Returns false if one can't be made.
 */
export async function fillQuickGameCalendar(
  db: Kysely<Database>,
  today: string,
  lastDate: string,
): Promise<boolean> {
  return runImmediateTransactionWithRetry(db, async (trx) => {
    const rows = await trx.selectFrom('quick_games').select(['date', 'letters']).execute();
    const latest = rows.reduce<string | null>(
      (max, row) => (max === null || row.date > max ? row.date : max),
      null,
    );
    let date = latest === null ? today : addDaysToIsoDate(latest, 1);
    if (date > lastDate) return true;

    const { blockedWords, extraWords } = await getWordlistsConfig(trx);
    const mainLetters = await getMainLettersByDate(trx);
    const usedLetters = new Set(rows.map((row) => row.letters));
    const replacedLetters = await getReplacedLetters(trx);
    const added: Array<QuickGameLetters & { date: string }> = [];
    let complete = true;
    for (; date <= lastDate; date = addDaysToIsoDate(date, 1)) {
      const rules = {
        blockedWords,
        extraWords,
        mainLetters: mainLetters(date),
        usedLetters,
        replacedLetters,
      };
      const game =
        BASE_QUICK_GAMES.find(
          (base) =>
            !usedLetters.has(base.letters) &&
            !replacedLetters.has(base.letters) &&
            isSuitable(base, rules),
        ) ?? drawQuickGame({ ...rules, usedLetters: new Set([...usedLetters, ...baseLetters]) });
      if (!game) {
        complete = false;
        break;
      }
      usedLetters.add(game.letters);
      added.push({ date, ...game });
    }
    if (added.length > 0) await trx.insertInto('quick_games').values(added).execute();
    return complete;
  });
}

async function readRow(db: Kysely<Database>, date: string) {
  return db.selectFrom('quick_games').selectAll().where('date', '=', date).executeTakeFirst();
}

/** Store the words of days that have arrived, unless they are stored already. */
async function storeWords(
  db: Kysely<Database>,
  rows: ReadonlyArray<QuickGameLetters & { date: string }>,
): Promise<void> {
  const { blockedWords, extraWords } = await getWordlistsConfig(db);
  for (const { date, letters, center } of rows) {
    const computed = computePuzzle(letters, center, blockedWords, extraWords);
    await runSingleWriteWithRetry(() =>
      db
        .updateTable('quick_games')
        .set({ computed_data: JSON.stringify(computed) })
        .where('date', '=', date)
        .where('letters', '=', letters)
        .where('center', '=', center)
        .where('computed_data', 'is', null)
        .execute(),
    );
  }
}

/**
 * Lock the days that have arrived but that nobody has opened. Call this before the blocked or
 * accepted words change, so that the change reaches only coming days.
 */
export async function lockReachedQuickGames(db: Kysely<Database>, today: string): Promise<void> {
  const rows = await db
    .selectFrom('quick_games')
    .select(['date', 'letters', 'center'])
    .where('date', '<=', today)
    .where('computed_data', 'is', null)
    .execute();
  if (rows.length > 0) await storeWords(db, rows);
}

/** How many of the coming days in the calendar have letters that make the word. */
export async function countUpcomingQuickGamesWithWord(
  db: Kysely<Database>,
  word: string,
  today: string,
): Promise<number> {
  if (word.length < MIN_WORD_LENGTH) return 0;
  const rows = await db
    .selectFrom('quick_games')
    .select(['letters', 'center'])
    .where('date', '>', today)
    .execute();
  return rows.filter((row) => isWordFormableByPuzzle(word, row.letters, row.center)).length;
}

/**
 * The game of a day that has arrived. Its words are stored by the first request of the day, or by
 * `lockReachedQuickGames` before that, so words blocked or accepted later do not change it.
 */
export async function getReachedQuickGame(
  db: Kysely<Database>,
  date: string,
  today: string,
): Promise<QuickGameDay | null> {
  let row = await readRow(db, date);
  if (!row && date === today) {
    await fillQuickGameCalendar(db, today, addDaysToIsoDate(today, DAYS_AHEAD));
    row = await readRow(db, date);
  }
  if (!row) return null;

  if (row.computed_data === null) {
    await storeWords(db, [row]);
    // Another request may have stored the day's words first
    row = (await readRow(db, date)) ?? row;
  }
  const data = parseComputedPuzzleData(row.computed_data);
  if (!data) return null;
  return {
    date,
    number: dayNumber(date),
    letters: row.letters,
    center: row.center,
    data,
  };
}

/** The game with this number, or null when it is unknown or its day has not arrived. */
export async function getReachedQuickGameByNumber(
  db: Kysely<Database>,
  number: number,
  today: string,
): Promise<QuickGameDay | null> {
  const date = addDaysToIsoDate(DAY_ZERO, number);
  return date > today ? null : getReachedQuickGame(db, date, today);
}

/** Days of the calendar for the admin, filled up to the last one asked for. */
export async function listQuickGames(
  db: Kysely<Database>,
  today: string,
  start: string,
  days: number,
): Promise<QuickGameDay[]> {
  const end = addDaysToIsoDate(start, days - 1);
  // At least the usual days ahead, and never without a limit, whatever dates are asked for
  const nearest = addDaysToIsoDate(today, DAYS_AHEAD);
  const farthest = addDaysToIsoDate(today, MAX_DAYS_AHEAD);
  const lastDate = end < nearest ? nearest : end > farthest ? farthest : end;
  await fillQuickGameCalendar(db, today, lastDate);

  const [rows, { blockedWords, extraWords }] = await Promise.all([
    db
      .selectFrom('quick_games')
      .selectAll()
      .where('date', '>=', start)
      .where('date', '<=', end)
      .orderBy('date', 'asc')
      .execute(),
    getWordlistsConfig(db),
  ]);
  return rows.map((row) => ({
    date: row.date,
    number: dayNumber(row.date),
    letters: row.letters,
    center: row.center,
    data:
      parseComputedPuzzleData(row.computed_data) ??
      computePuzzle(row.letters, row.center, blockedWords, extraWords),
  }));
}

export async function getQuickGameDatesWithLetters(
  db: Kysely<Database>,
  letters: string,
  exceptDate: string,
): Promise<string[]> {
  const rows = await db
    .selectFrom('quick_games')
    .select('date')
    .where('letters', '=', letters)
    .where('date', '!=', exceptDate)
    .orderBy('date', 'asc')
    .execute();
  return rows.map((row) => row.date);
}

/**
 * Change a day that has not arrived. The letters it had are not used again by themselves. Returns
 * false when there is no such day.
 */
export async function updateQuickGame(
  db: Kysely<Database>,
  date: string,
  today: string,
  game: QuickGameLetters,
): Promise<boolean> {
  const old = await readRow(db, date);
  const result = await db
    .updateTable('quick_games')
    .set({ ...game, updated_at: sql`datetime('now')` })
    .where('date', '=', date)
    .where('date', '>', today)
    .where('computed_data', 'is', null)
    .executeTakeFirst();
  if (!old || result.numUpdatedRows === 0n) return false;
  if (old.letters !== game.letters) {
    await db
      .insertInto('quick_games_replaced')
      .values({ letters: old.letters })
      .onConflict((oc) => oc.doNothing())
      .execute();
  }
  return true;
}

/**
 * Send a coming day's game to another coming day. With `swap` the two days trade games, and with
 * `insert` the days between them move by one. Returns false when either day can't be changed.
 */
export async function moveQuickGame(
  db: Kysely<Database>,
  today: string,
  from: string,
  to: string,
  mode: 'swap' | 'insert',
): Promise<boolean> {
  const [first, last] = from < to ? [from, to] : [to, from];
  const rows = await db
    .selectFrom('quick_games')
    .select(['date', 'letters', 'center'])
    .where('date', '>=', first)
    .where('date', '<=', last)
    .where('date', '>', today)
    .where('computed_data', 'is', null)
    .orderBy('date', 'asc')
    .execute();
  if (from === to || rows[0]?.date !== first || rows.at(-1)?.date !== last) return false;

  const dates = rows.map((row) => row.date);
  const games = rows.map(({ letters, center }) => ({ letters, center }));
  if (mode === 'swap') {
    [games[0], games[games.length - 1]] = [games.at(-1)!, games[0]!];
  } else if (from < to) {
    games.push(games.shift()!);
  } else {
    games.unshift(games.pop()!);
  }
  await db
    .insertInto('quick_games')
    .values(games.map((game, i) => ({ date: dates[i]!, ...game })))
    .onConflict((oc) =>
      oc.column('date').doUpdateSet((eb) => ({
        letters: eb.ref('excluded.letters'),
        center: eb.ref('excluded.center'),
        updated_at: sql`datetime('now')`,
      })),
    )
    .execute();
  return true;
}

/** Draw a new game for a day, unlike the one it has, those of the other days and the replaced ones. */
export async function redrawQuickGame(
  db: Kysely<Database>,
  date: string,
): Promise<QuickGameLetters | null> {
  const [rows, replacedLetters, { blockedWords, extraWords }, mainLetters] = await Promise.all([
    db.selectFrom('quick_games').select('letters').execute(),
    getReplacedLetters(db),
    getWordlistsConfig(db),
    getMainLettersByDate(db),
  ]);
  return drawQuickGame({
    blockedWords,
    extraWords,
    usedLetters: new Set([...rows.map((row) => row.letters), ...baseLetters]),
    replacedLetters,
    mainLetters: mainLetters(date),
  });
}
