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
import { computePuzzle, type PuzzleData } from '../puzzle/wordlist.js';
import { parseComputedPuzzleData } from '../puzzle/wordlist-helpers.js';
import { drawQuickGame, type QuickGameLetters } from './quick-game-generator.js';

/** How many days ahead the calendar is filled. */
const DAYS_AHEAD = 30;

export interface QuickGameDay extends QuickGameLetters {
  date: string;
  number: number;
  data: Pick<PuzzleData, 'words' | 'max_score' | 'hint_data'>;
}

/** The first day of the calendar, or null while it is empty. */
export async function getFirstQuickGameDate(db: Kysely<Database>): Promise<string | null> {
  const row = await db
    .selectFrom('quick_games')
    .select((eb) => eb.fn.min('date').as('first'))
    .executeTakeFirst();
  return row?.first ?? null;
}

/** The number of a day's game, counted from the first day of the calendar. */
export const dayNumber = (first: string, date: string): number =>
  Math.round((parseIsoDateUtcMs(date) - parseIsoDateUtcMs(first)) / 86_400_000) + 1;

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

/** Give every day from the last filled one to `lastDate` a game. Returns false if one can't be made. */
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
    const added: Array<QuickGameLetters & { date: string }> = [];
    let complete = true;
    for (; date <= lastDate; date = addDaysToIsoDate(date, 1)) {
      const game = drawQuickGame({
        blockedWords,
        extraWords,
        usedLetters,
        mainLetters: mainLetters(date),
      });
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

/**
 * The game of a day that has arrived. The first request of the day stores its words, so words
 * blocked or accepted later do not change a game that people may have played.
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
  const first = await getFirstQuickGameDate(db);
  if (!row || first === null) return null;

  if (row.computed_data === null) {
    const { letters, center } = row;
    const { blockedWords, extraWords } = await getWordlistsConfig(db);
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
    // Another request may have stored the day's words first
    row = (await readRow(db, date)) ?? row;
  }
  const data = parseComputedPuzzleData(row.computed_data);
  if (!data) return null;
  return {
    date,
    number: dayNumber(first, date),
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
  const first = await getFirstQuickGameDate(db);
  if (first === null || number < 1) return null;
  const date = addDaysToIsoDate(first, number - 1);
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
  const farthest = addDaysToIsoDate(today, DAYS_AHEAD * 2);
  const lastDate = end < nearest ? nearest : end > farthest ? farthest : end;
  await fillQuickGameCalendar(db, today, lastDate);

  const [rows, first, { blockedWords, extraWords }] = await Promise.all([
    db
      .selectFrom('quick_games')
      .selectAll()
      .where('date', '>=', start)
      .where('date', '<=', end)
      .orderBy('date', 'asc')
      .execute(),
    getFirstQuickGameDate(db),
    getWordlistsConfig(db),
  ]);
  return rows.map((row) => ({
    date: row.date,
    number: dayNumber(first ?? row.date, row.date),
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

/** Change a day that has not arrived. Returns false when there is no such day. */
export async function updateQuickGame(
  db: Kysely<Database>,
  date: string,
  today: string,
  game: QuickGameLetters,
): Promise<boolean> {
  const result = await db
    .updateTable('quick_games')
    .set({ ...game, updated_at: sql`datetime('now')` })
    .where('date', '=', date)
    .where('date', '>', today)
    .where('computed_data', 'is', null)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

/** Draw a new game for a day, unlike the one it has and those of the other days. */
export async function redrawQuickGame(
  db: Kysely<Database>,
  date: string,
): Promise<QuickGameLetters | null> {
  const [rows, { blockedWords, extraWords }, mainLetters] = await Promise.all([
    db.selectFrom('quick_games').select('letters').execute(),
    getWordlistsConfig(db),
    getMainLettersByDate(db),
  ]);
  return drawQuickGame({
    blockedWords,
    extraWords,
    usedLetters: new Set(rows.map((row) => row.letters)),
    mainLetters: mainLetters(date),
  });
}
