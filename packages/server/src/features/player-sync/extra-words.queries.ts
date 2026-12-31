import { getHelsinkiDateString, type ExtraWordsGame, type ExtraWordsSync } from '@sanakenno/shared';
import type { Kysely } from 'kysely';
import { runSingleWriteWithRetry } from '../../db/retry.js';
import type { Database } from '../../db/schema.js';
import { getBlockedWords, getBonusWords } from '../puzzle/custom-words.queries.js';
import { resolveSlotScheduleInfo } from '../puzzle/puzzle-rotation.js';
import { getEpochDate, getPuzzleForSync } from '../puzzle/puzzle.queries.js';
import { isQuickGameOpen } from '../quick-game/quick-game-access.js';
import { getReachedQuickGameByNumber } from '../quick-game/quick-game.queries.js';
import { pickBonusWords, type BonusWordsPuzzle } from '../supporter/puzzle-bonus-words.js';

const PUZZLE_CHUNK_SIZE = 10;
const INSERT_CHUNK_SIZE = 200;

type GameWords = Map<number, Set<string>>;
type PuzzleLoader = (puzzleNumber: number) => Promise<BonusWordsPuzzle | null>;

async function readExtraWords(db: Kysely<Database>, playerId: number): Promise<ExtraWordsSync> {
  const rows = await db
    .selectFrom('player_extra_words')
    .select(['game', 'puzzle_number', 'word'])
    .where('player_id', '=', playerId)
    .orderBy('game')
    .orderBy('puzzle_number')
    .orderBy('found_at')
    .orderBy('word')
    .execute();

  const puzzles: ExtraWordsSync['puzzles'] = [];
  for (const row of rows) {
    const last = puzzles.at(-1);
    const puzzleNumber = Number(row.puzzle_number);
    if (last?.game === row.game && last.puzzle_number === puzzleNumber) last.words.push(row.word);
    else puzzles.push({ game: row.game, puzzle_number: puzzleNumber, words: [row.word] });
  }
  return { puzzles };
}

/** Load Sanakenno's puzzles by slot, leaving out the ones that players have not reached. */
async function sanakennoLoader(db: Kysely<Database>): Promise<PuzzleLoader> {
  const [rows, epochDate] = await Promise.all([
    db
      .selectFrom('puzzles')
      .select(['slot', 'frozen_at', 'created_at'])
      .where('is_active', '=', 1)
      .orderBy('slot')
      .execute(),
    getEpochDate(db),
  ]);
  const activeSlots = rows.map((row) => Number(row.slot));
  const metaBySlot = new Map(
    rows.map((row) => [Number(row.slot), { frozenAt: row.frozen_at, createdAt: row.created_at }]),
  );
  const today = getHelsinkiDateString();
  return async (slot) => {
    const meta = metaBySlot.get(slot);
    const { relation } = resolveSlotScheduleInfo(activeSlots, epochDate, slot, today, meta);
    return relation === 'future' || relation === 'inactive' ? null : getPuzzleForSync(db, slot);
  };
}

/** Load Pikakenno's games by number, leaving out the days that have not arrived. */
async function pikakennoLoader(db: Kysely<Database>): Promise<PuzzleLoader> {
  if (!isQuickGameOpen()) return async () => null;
  const today = getHelsinkiDateString();
  return async (number) => {
    const day = await getReachedQuickGameByNumber(db, number, today);
    return day && { words: day.data.words, all_letters: day.letters, center: day.center };
  };
}

const PUZZLE_LOADERS: Record<ExtraWordsGame, (db: Kysely<Database>) => Promise<PuzzleLoader>> = {
  sanakenno: sanakennoLoader,
  pikakenno: pikakennoLoader,
};

/** The words sent by the device that are not saved yet, by game and puzzle. */
function findNewWords(
  incoming: ExtraWordsSync,
  saved: ExtraWordsSync,
  bonusWords: ReadonlySet<string>,
): Map<ExtraWordsGame, GameWords> {
  const savedKeys = new Set(
    saved.puzzles.flatMap((p) => p.words.map((word) => `${p.game}/${p.puzzle_number}/${word}`)),
  );
  const byGame = new Map<ExtraWordsGame, GameWords>();
  for (const { game, puzzle_number: puzzleNumber, words } of incoming.puzzles) {
    for (const word of words) {
      if (!bonusWords.has(word) || savedKeys.has(`${game}/${puzzleNumber}/${word}`)) continue;
      const puzzles: GameWords = byGame.get(game) ?? new Map();
      byGame.set(game, puzzles);
      puzzles.set(puzzleNumber, (puzzles.get(puzzleNumber) ?? new Set()).add(word));
    }
  }
  return byGame;
}

/**
 * Save the extra words that a device has found and return all that are saved for the player.
 * Words are only ever added. A word that is not an extra word of its puzzle is left out.
 */
export async function syncExtraWords(
  db: Kysely<Database>,
  playerId: number,
  incoming: ExtraWordsSync,
): Promise<ExtraWordsSync> {
  const saved = await readExtraWords(db, playerId);
  if (incoming.puzzles.length === 0) return saved;

  const [bonusWords, blockedWords] = await Promise.all([getBonusWords(db), getBlockedWords(db)]);
  const newWords = findNewWords(incoming, saved, new Set(bonusWords));

  const rows: Array<{
    player_id: number;
    game: ExtraWordsGame;
    puzzle_number: number;
    word: string;
  }> = [];
  for (const [game, puzzles] of newWords) {
    const loadPuzzle = await PUZZLE_LOADERS[game](db);
    const entries = [...puzzles];
    for (let i = 0; i < entries.length; i += PUZZLE_CHUNK_SIZE) {
      await Promise.all(
        entries.slice(i, i + PUZZLE_CHUNK_SIZE).map(async ([puzzleNumber, words]) => {
          const puzzle = await loadPuzzle(puzzleNumber);
          if (!puzzle) return;
          for (const word of pickBonusWords(puzzle, [...words], blockedWords)) {
            rows.push({ player_id: playerId, game, puzzle_number: puzzleNumber, word });
          }
        }),
      );
    }
  }
  if (rows.length === 0) return saved;

  for (let i = 0; i < rows.length; i += INSERT_CHUNK_SIZE) {
    const chunk = rows.slice(i, i + INSERT_CHUNK_SIZE);
    await runSingleWriteWithRetry(() =>
      db
        .insertInto('player_extra_words')
        .values(chunk)
        .onConflict((oc) => oc.doNothing())
        .execute(),
    );
  }
  return readExtraWords(db, playerId);
}
