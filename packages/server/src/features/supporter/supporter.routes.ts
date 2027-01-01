import { zValidator } from '@hono/zod-validator';
import {
  BonusWordsResponseSchema,
  getHelsinkiDateString,
  SupporterCheckoutRequestSchema,
  SupporterCheckoutResponseSchema,
  SupporterDemoCompleteSchema,
  SupporterStatusResponseSchema,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { runImmediateTransactionWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import { zodErrorHook } from '../../lib/zod-validator.js';
import {
  requirePlayerAuth,
  supporterCheckoutRateLimit,
  type PlayerVariables,
} from '../player-auth/player-auth.middleware.js';
import { getBlockedWords, getBonusWords } from '../puzzle/custom-words.queries.js';
import { getPuzzleForSync, getSlotScheduleInfo } from '../puzzle/puzzle.queries.js';
import { hashWord } from '../puzzle/wordlist.js';
import { isQuickGameOpen } from '../quick-game/quick-game-access.js';
import { getReachedQuickGameByNumber } from '../quick-game/quick-game.queries.js';
import { getPaymentProvider, isCheckoutAvailable, verifyDemoToken } from './payment-provider.js';
import { pickBonusWords } from './puzzle-bonus-words.js';
import { areThemesLocked, resolveSupporterAccess } from './supporter-access.js';
import { recordSupporterPayment } from './supporter.queries.js';

/**
 * Mount supporter status, checkout, webhook, staging demo completion, and bonus-word hash routes.
 */
export function createSupporterRoutes(db: Kysely<Database>) {
  const authMiddleware = requirePlayerAuth(db);

  return new Hono<{ Variables: PlayerVariables }>()
    .get('/', async (c) => {
      c.header('Cache-Control', 'no-store');
      const { unlocked, supporterSince } = await resolveSupporterAccess(db, c);
      return c.json(
        SupporterStatusResponseSchema.parse({
          unlocked,
          quick_game: isQuickGameOpen(),
          themes_locked: areThemesLocked(unlocked),
          checkout_available: isCheckoutAvailable(),
          supporter_since: supporterSince,
        }),
        200,
      );
    })
    .post(
      '/checkout',
      authMiddleware,
      supporterCheckoutRateLimit,
      zValidator('json', SupporterCheckoutRequestSchema, zodErrorHook('Virheellinen pyyntö')),
      async (c) => {
        c.header('Cache-Control', 'no-store');
        const provider = getPaymentProvider();
        if (!provider.enabled) {
          return c.json({ error: 'Maksaminen ei ole vielä käytössä' }, 503);
        }
        const player = c.get('player');
        const body = c.req.valid('json');
        const rawBaseUrl = process.env.BASE_URL ?? '';
        const baseUrl = /^https?:\/\//i.test(rawBaseUrl) ? rawBaseUrl : 'https://sanakenno.fi';
        const session = await provider.createCheckoutSession({
          playerId: player.playerId,
          amountCents: body.amount_cents,
          returnPath: body.return_path ?? '/',
          baseUrl,
        });
        return c.json(
          SupporterCheckoutResponseSchema.parse({
            checkout_url: session.checkoutUrl,
            ...(session.demoToken ? { demo_token: session.demoToken } : {}),
          }),
          200,
        );
      },
    )
    .post(
      '/demo-complete',
      authMiddleware,
      zValidator('json', SupporterDemoCompleteSchema, zodErrorHook('Virheellinen pyyntö')),
      async (c) => {
        c.header('Cache-Control', 'no-store');
        if (getPaymentProvider().name !== 'demo') {
          return c.json({ error: 'Not found' }, 404);
        }
        const player = c.get('player');
        const { token } = c.req.valid('json');
        const verified = verifyDemoToken(token, player.playerId);
        if (!verified) {
          return c.json({ error: 'Virheellinen tai vanhentunut maksutunniste' }, 400);
        }
        const result = await runImmediateTransactionWithRetry(db, (trx) =>
          recordSupporterPayment(trx, {
            provider: 'demo',
            providerPaymentId: verified.paymentId,
            playerId: player.playerId,
            amountCents: verified.amountCents,
            currency: 'EUR',
            status: 'completed',
          }),
        );
        return c.json(
          { status: 'ok' as const, unlocked: true, supporter_since: result.supporterSince },
          200,
        );
      },
    )
    .post('/webhook/:provider', async (c) => {
      c.header('Cache-Control', 'no-store');
      const providerParam = c.req.param('provider');
      const provider = getPaymentProvider();
      if (!provider.enabled || provider.name !== providerParam) {
        return c.json({ error: 'Not found' }, 404);
      }
      const rawBody = await c.req.text();
      const event = await provider.verifyAndParseWebhook(rawBody, c.req.raw.headers);
      if (event === 'invalid_signature') {
        return c.json({ error: 'Invalid signature' }, 401);
      }
      if (!event) {
        return c.json({ status: 'ignored' as const }, 200);
      }
      const result = await runImmediateTransactionWithRetry(db, (trx) =>
        recordSupporterPayment(trx, event),
      );
      if (!result.playerFound) {
        return c.json({ error: 'Player not found' }, 404);
      }
      return c.json({ status: 'ok' as const }, 200);
    })
    .get('/bonus-words/:number', async (c) => {
      c.header('Cache-Control', 'no-store');
      const rawNumber = c.req.param('number');
      if (!/^\d+$/.test(rawNumber)) {
        return c.json({ error: 'Invalid puzzle number' }, 400);
      }
      const { unlocked } = await resolveSupporterAccess(db, c);
      if (!unlocked) {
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
      const { unlocked } = await resolveSupporterAccess(db, c);
      if (!unlocked || !isQuickGameOpen()) {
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
