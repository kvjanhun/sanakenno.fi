import {
  BonusWordsResponseSchema,
  getHelsinkiDateString,
  SupporterStatusResponseSchema,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import { getBlockedWords, getBonusWords } from '../puzzle/custom-words.queries.js';
import { getPuzzleForSync, getSlotScheduleInfo } from '../puzzle/puzzle.queries.js';
import { hashWord } from '../puzzle/wordlist.js';
import { isQuickGameOpen } from '../quick-game/quick-game-access.js';
import { getReachedQuickGameByNumber } from '../quick-game/quick-game.queries.js';
import { pickBonusWords } from './puzzle-bonus-words.js';
import { areThemesLocked, isSupporterUnlocked } from './supporter-access.js';

/** Mount GET /api/supporter, /api/supporter/bonus-words/:number and /quick-bonus-words/:number. */
export function createSupporterRoutes(db: Kysely<Database>) {
  return new Hono()
    .get('/', (c) => {
      c.header('Cache-Control', 'no-store');
      return c.json(
        SupporterStatusResponseSchema.parse({
          unlocked: isSupporterUnlocked(),
          quick_game: isQuickGameOpen(),
          themes_locked: areThemesLocked(),
        }),
        200,
      );
    })
    .get('/bonus-words/:number', async (c) => {
      c.header('Cache-Control', 'no-store');
      const rawNumber = c.req.param('number');
      if (!/^\d+$/.test(rawNumber)) {
        return c.json({ error: 'Invalid puzzle number' }, 400);
      }
      if (!isSupporterUnlocked()) {
        return c.json({ error: 'Supporters only' }, 403);
      }

      const slot = Number.parseInt(rawNumber, 10);
      const { relation } = await getSlotScheduleInfo(db, slot, getHelsinkiDateString());
      if (relation === 'inactive') {
        return c.json({ error: 'Puzzle not found' }, 404);
      }
      if (relation === 'future') {
        return c.json({ error: 'Future puzzles are not available' }, 403);
      }

      const [puzzle, bonusWords, blockedWords] = await Promise.all([
        getPuzzleForSync(db, slot),
        getBonusWords(db),
        getBlockedWords(db),
      ]);
      if (!puzzle) {
        return c.json({ error: 'Puzzle not found' }, 404);
      }

      const words = pickBonusWords(puzzle, bonusWords, blockedWords);
      return c.json(
        BonusWordsResponseSchema.parse({
          puzzle_number: slot,
          word_hashes: words.map((word) => hashWord(word)),
        }),
        200,
      );
    })
    .get('/quick-bonus-words/:number', async (c) => {
      c.header('Cache-Control', 'no-store');
      const rawNumber = c.req.param('number');
      if (!/^\d{1,6}$/.test(rawNumber)) {
        return c.json({ error: 'Invalid game number' }, 400);
      }
      if (!isSupporterUnlocked() || !isQuickGameOpen()) {
        return c.json({ error: 'Supporters only' }, 403);
      }

      const number = Number.parseInt(rawNumber, 10);
      const [game, bonusWords, blockedWords] = await Promise.all([
        getReachedQuickGameByNumber(db, number, getHelsinkiDateString()),
        getBonusWords(db),
        getBlockedWords(db),
      ]);
      if (!game) {
        return c.json({ error: 'Game not found' }, 404);
      }
      const puzzle = { words: game.data.words, all_letters: game.letters, center: game.center };
      return c.json(
        BonusWordsResponseSchema.parse({
          puzzle_number: number,
          word_hashes: pickBonusWords(puzzle, bonusWords, blockedWords).map(hashWord),
        }),
        200,
      );
    });
}
