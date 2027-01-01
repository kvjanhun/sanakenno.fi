import { zValidator } from '@hono/zod-validator';
import {
  DailyQuickGameSchema,
  getHelsinkiDateString,
  QuickGameDateQuerySchema,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import { zodErrorHook } from '../../lib/zod-validator.js';
import { filterCustomWords } from '../puzzle/wordlist.js';
import { resolveSupporterAccess } from '../supporter/supporter-access.js';
import { isQuickGameOpen } from './quick-game-access.js';
import { getReachedQuickGame } from './quick-game.queries.js';

/** Mount GET /api/quick-game, the Pikakenno of today, or of an earlier day for the archive. */
export function createQuickGameRoutes(db: Kysely<Database>) {
  return new Hono().get(
    '/',
    zValidator('query', QuickGameDateQuerySchema, zodErrorHook('Invalid date parameter')),
    async (c) => {
      c.header('Cache-Control', 'no-store');
      if (!isQuickGameOpen()) {
        return c.json({ error: 'Not open yet' }, 403);
      }
      const today = getHelsinkiDateString();
      const date = c.req.valid('query').date ?? today;
      if (date > today) {
        return c.json({ error: 'Future games are not available' }, 403);
      }
      if (date < today && !(await resolveSupporterAccess(db, c)).unlocked) {
        return c.json({ error: 'Supporters only' }, 403);
      }
      const game = await getReachedQuickGame(db, date, today);
      if (!game) {
        return c.json({ error: 'Game not found' }, 404);
      }
      return c.json(
        DailyQuickGameSchema.parse({
          number: game.number,
          date,
          center: game.center,
          letters: game.letters.split(','),
          words: game.data.words,
          custom_words: filterCustomWords(game.data.words),
          max_score: game.data.max_score,
        }),
        200,
      );
    },
  );
}
