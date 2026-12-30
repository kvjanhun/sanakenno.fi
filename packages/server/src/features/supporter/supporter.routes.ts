import {
  BonusWordsResponseSchema,
  getHelsinkiDateString,
  QuickGameSchema,
  SupporterStatusResponseSchema,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import {
  getBlockedWords,
  getBonusWords,
  getWordlistsConfig,
} from '../puzzle/custom-words.queries.js';
import { isWordFormableByPuzzle } from '../puzzle/puzzle-freeze.queries.js';
import { getPuzzleForSync, getSlotScheduleInfo } from '../puzzle/puzzle.queries.js';
import { hashWord } from '../puzzle/wordlist.js';
import { getClientIp, SlidingWindowRateLimiter } from '../player-auth/rate-limiter.js';
import { isQuickGameOpen } from '../quick-game/quick-game-access.js';
import { createQuickGame } from './quick-game.js';
import { isSupporterUnlocked } from './supporter-access.js';

const quickGameLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 30 });

/** Mount GET /api/supporter, /api/supporter/quick-game and /api/supporter/bonus-words/:number. */
export function createSupporterRoutes(db: Kysely<Database>) {
  return new Hono()
    .get('/', (c) => {
      c.header('Cache-Control', 'no-store');
      return c.json(
        SupporterStatusResponseSchema.parse({
          unlocked: isSupporterUnlocked(),
          quick_game: isQuickGameOpen(),
        }),
        200,
      );
    })
    .get('/quick-game', async (c) => {
      c.header('Cache-Control', 'no-store');
      if (!isSupporterUnlocked()) {
        return c.json({ error: 'Supporters only' }, 403);
      }
      if (!quickGameLimiter.isAllowed(getClientIp(c))) {
        return c.json({ error: 'Too many requests' }, 429);
      }
      const { blockedWords, extraWords } = await getWordlistsConfig(db);
      const game = createQuickGame(blockedWords, extraWords);
      if (!game) {
        return c.json({ error: 'No game available' }, 503);
      }
      return c.json(QuickGameSchema.parse(game), 200);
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

      const taken = new Set([...puzzle.words, ...blockedWords]);
      const words = bonusWords.filter(
        (word) =>
          !taken.has(word) && isWordFormableByPuzzle(word, puzzle.all_letters, puzzle.center),
      );
      return c.json(
        BonusWordsResponseSchema.parse({
          puzzle_number: slot,
          word_hashes: words.map((word) => hashWord(word)),
        }),
        200,
      );
    });
}
