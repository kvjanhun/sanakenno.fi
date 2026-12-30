import { zValidator } from '@hono/zod-validator';
import {
  AdminQuickGameMovePayloadSchema,
  AdminQuickGamePreviewQuerySchema,
  AdminQuickGameSavePayloadSchema,
  AdminQuickGamesQuerySchema,
  AdminQuickStatsQuerySchema,
  getHelsinkiDateString,
  isFinnishAlphabetOnly,
  QUICK_GAME_LETTERS,
  QUICK_GAME_MAX_SHARED_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
  type AdminQuickGame,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { runImmediateTransactionWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import { zodErrorHook } from '../../lib/zod-validator.js';
import {
  requireAdminAuth,
  requireCsrf,
  securityHeaders,
  type AdminVariables,
} from '../admin-auth/admin-auth.middleware.js';
import { insertAdminLog } from '../admin-auth/admin-auth.queries.js';
import { addDaysToIsoDate } from '../puzzle/puzzle-rotation.js';
import { getWordlistsConfig } from '../puzzle/custom-words.queries.js';
import { computePuzzle, computeVariations } from '../puzzle/wordlist.js';
import { isQuickGameOpen } from './quick-game-access.js';
import { getQuickGameStats } from './quick-days.queries.js';
import { sharedLetters } from './quick-game-generator.js';
import {
  getMainLettersByDate,
  getQuickGameDatesWithLetters,
  listQuickGames,
  moveQuickGame,
  redrawQuickGame,
  updateQuickGame,
} from './quick-game.queries.js';

const LOCKED_ERROR = 'Vain tulevia päiviä voi muuttaa';

/** Five different letters in order, separated by commas, or null. */
function parseLetters(raw: string): string | null {
  const letters = [...new Set(raw.toLowerCase().replace(/[\s,]/g, ''))].sort();
  if (letters.length !== QUICK_GAME_LETTERS || !isFinnishAlphabetOnly(letters.join(''))) {
    return null;
  }
  return letters.join(',');
}

/** Mount the calendar of Pikakenno at /api/admin/quick-games. */
export function createAdminQuickGameRoutes(db: Kysely<Database>) {
  const admin = new Hono<{ Variables: AdminVariables }>();

  admin.use('*', securityHeaders);
  admin.use('*', requireAdminAuth(db));

  return admin
    .get(
      '/',
      zValidator('query', AdminQuickGamesQuerySchema, zodErrorHook('Virheelliset hakuparametrit')),
      async (c) => {
        if (!isQuickGameOpen()) {
          return c.json({ open: false, games: [] as AdminQuickGame[] }, 200);
        }
        const today = getHelsinkiDateString();
        const { start = today, days = 14 } = c.req.valid('query');
        const [games, mainLetters] = await Promise.all([
          listQuickGames(db, today, start, days),
          getMainLettersByDate(db),
        ]);
        return c.json(
          {
            open: true,
            games: games.map((game): AdminQuickGame => ({
              number: game.number,
              date: game.date,
              is_today: game.date === today,
              editable: game.date > today,
              letters: game.letters.split(','),
              center: game.center,
              words: game.data.words,
              max_score: game.data.max_score,
              pangram_count: game.data.hint_data.pangram_count,
              shared_letters: sharedLetters(game.letters, mainLetters(game.date)),
            })),
          },
          200,
        );
      },
    )
    .get(
      '/preview',
      zValidator('query', AdminQuickGamePreviewQuerySchema, zodErrorHook('Kirjaimet puuttuvat')),
      async (c) => {
        const letters = parseLetters(c.req.valid('query').letters);
        if (!letters) return c.json({ error: 'Anna viisi eri kirjainta' }, 400);
        const { blockedWords, extraWords } = await getWordlistsConfig(db);
        return c.json(
          {
            letters: letters.split(','),
            variations: computeVariations(letters, blockedWords, extraWords),
          },
          200,
        );
      },
    )
    .get(
      '/stats',
      zValidator('query', AdminQuickStatsQuerySchema, zodErrorHook('Virheelliset hakuparametrit')),
      async (c) => {
        const { days = 7 } = c.req.valid('query');
        const start = addDaysToIsoDate(getHelsinkiDateString(), 1 - days);
        return c.json({ days: await getQuickGameStats(db, start) }, 200);
      },
    )
    .put(
      '/:date',
      requireCsrf,
      zValidator('json', AdminQuickGameSavePayloadSchema, zodErrorHook('Virheellinen peli')),
      async (c) => {
        const date = c.req.param('date');
        const body = c.req.valid('json');
        const today = getHelsinkiDateString();
        if (date <= today) return c.json({ error: LOCKED_ERROR }, 409);
        const letters = parseLetters(body.letters);
        const center = body.center.trim().toLowerCase();
        if (!letters || !letters.split(',').includes(center)) {
          return c.json({ error: 'Anna viisi eri kirjainta ja niistä keskikirjain' }, 400);
        }

        const [{ blockedWords, extraWords }, mainLetters, sameLetters] = await Promise.all([
          getWordlistsConfig(db),
          getMainLettersByDate(db),
          getQuickGameDatesWithLetters(db, letters, date),
        ]);
        const { hint_data } = computePuzzle(letters, center, blockedWords, extraWords);
        if (hint_data.word_count === 0) {
          return c.json({ error: 'Näillä kirjaimilla ei ole yhtään sanaa' }, 400);
        }
        const concerns: string[] = [];
        if (
          hint_data.word_count < QUICK_GAME_MIN_WORDS ||
          hint_data.word_count > QUICK_GAME_MAX_WORDS
        ) {
          concerns.push(`sanoja on ${hint_data.word_count}`);
        }
        if (hint_data.pangram_count === 0) concerns.push('pangrammia ei ole');
        const shared = sharedLetters(letters, mainLetters(date));
        if (shared.length > QUICK_GAME_MAX_SHARED_LETTERS) {
          concerns.push(`päivän Sanakennossa on samoista kirjaimista ${shared.length}`);
        }
        if (sameLetters.length > 0)
          concerns.push(`samat kirjaimet ovat päivällä ${sameLetters[0]}`);
        if (concerns.length > 0 && !body.force) {
          return c.json(
            {
              error: `Tallennetaanko silti? Huomaa: ${concerns.join(', ')}.`,
              requires_force: true,
            },
            409,
          );
        }

        const { adminId } = c.get('admin');
        const saved = await runImmediateTransactionWithRetry(db, async (trx) => {
          if (!(await updateQuickGame(trx, date, today, { letters, center }))) return false;
          await insertAdminLog(
            trx,
            adminId,
            'quick_game_save',
            `date=${date},letters=${letters},center=${center}`,
          );
          return true;
        });
        if (!saved) return c.json({ error: 'Päivää ei löydy' }, 404);
        return c.json({ date, letters: letters.split(','), center }, 200);
      },
    )
    .post(
      '/:date/move',
      requireCsrf,
      zValidator('json', AdminQuickGameMovePayloadSchema, zodErrorHook('Virheellinen siirto')),
      async (c) => {
        const from = c.req.param('date');
        const { to, mode } = c.req.valid('json');
        const today = getHelsinkiDateString();
        if (from <= today || to <= today) return c.json({ error: LOCKED_ERROR }, 409);
        const { adminId } = c.get('admin');
        const moved = await runImmediateTransactionWithRetry(db, async (trx) => {
          if (!(await moveQuickGame(trx, today, from, to, mode))) return false;
          await insertAdminLog(
            trx,
            adminId,
            'quick_game_move',
            `from=${from},to=${to},mode=${mode}`,
          );
          return true;
        });
        if (!moved) return c.json({ error: 'Päivää ei löydy kalenterista' }, 404);
        return c.json({ from, to, mode }, 200);
      },
    )
    .post('/:date/redraw', requireCsrf, async (c) => {
      const date = c.req.param('date') ?? '';
      const today = getHelsinkiDateString();
      if (date <= today) return c.json({ error: LOCKED_ERROR }, 409);
      const game = await redrawQuickGame(db, date);
      if (!game) return c.json({ error: 'Uutta peliä ei löytynyt' }, 503);
      const { adminId } = c.get('admin');
      const saved = await runImmediateTransactionWithRetry(db, async (trx) => {
        if (!(await updateQuickGame(trx, date, today, game))) return false;
        await insertAdminLog(
          trx,
          adminId,
          'quick_game_redraw',
          `date=${date},letters=${game.letters},center=${game.center}`,
        );
        return true;
      });
      if (!saved) return c.json({ error: 'Päivää ei löydy' }, 404);
      return c.json({ date, letters: game.letters.split(','), center: game.center }, 200);
    });
}
