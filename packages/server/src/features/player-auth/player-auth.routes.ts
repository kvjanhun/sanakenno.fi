import { zValidator } from '@hono/zod-validator';
import {
  DeviceKeyPayloadSchema,
  getHelsinkiDateString,
  TransferCreatePayloadSchema,
  TransferUsePayloadSchema,
  type TransferCreatePayload,
} from '@sanakenno/shared';
import { Hono, type Context } from 'hono';
import type { Kysely } from 'kysely';
import { runImmediateTransactionWithRetry, runSingleWriteWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import { zodErrorHook } from '../../lib/zod-validator.js';
import {
  bulkUpsertLocalData,
  fetchPlayerData,
  preloadBulkPuzzleMeta,
} from '../player-sync/player-sync.queries.js';
import { loadQuickGameFacts, mergePlayerQuickDays } from '../quick-game/quick-days.queries.js';
import { carryOverSupporterOnTransfer } from '../supporter/supporter.queries.js';
import {
  initPlayerRateLimit,
  isEmailRateLimited,
  recordEmailRateLimit,
  requirePlayerAuth,
  transferCreateRateLimit,
  transferTicketRateLimit,
  transferUseRateLimit,
  type PlayerVariables,
} from './player-auth.middleware.js';
import {
  cleanupExpiredPlayerSessions,
  countActivePlayerSessions,
  createDeviceKey,
  createPlayerIdentity,
  createPlayerSession,
  createTransferTicket,
  deletePlayerSession,
  extendPlayerSessionIfExpiring,
  findPlayerIdByKey,
  getTransferTicket,
  markTransferTicketUsed,
  rotatePlayerKeyAndInvalidateOtherSessions,
  validatePlayerToken,
} from './player-auth.queries.js';
import { sendTransferLink } from './send-transfer-link.js';

const PLAYER_KEY_HEX_RE = /^[0-9a-f]{64}$/i;

class TransferTicketClaimError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransferTicketClaimError';
  }
}

const transferEmailErrorHook = zodErrorHook<{ Variables: PlayerVariables }>((err) => {
  const issue = err.issues[0];
  const field = issue?.path[0];
  if (field === 'player_key') return { error: 'Tunniste puuttuu' };
  if (field === 'email') {
    return {
      error:
        issue?.code === 'invalid_string'
          ? 'Virheellinen sähköpostiosoite'
          : 'Sähköpostiosoite puuttuu',
    };
  }
  return { error: 'Virheellinen pyyntö' };
});

/**
 * Run a write for the signed-in player, reading the session again under the write lock, since
 * another device may have revoked it after the middleware ran.
 * Returns null when the session is gone.
 */
async function writeAsCurrentPlayer<T>(
  db: Kysely<Database>,
  token: string,
  work: (trx: Kysely<Database>, playerId: number) => Promise<T>,
): Promise<T | null> {
  return await runImmediateTransactionWithRetry(db, async (trx) => {
    const session = await validatePlayerToken(trx, token);
    return session ? await work(trx, session.playerId) : null;
  });
}

async function handleTransferEmail(
  db: Kysely<Database>,
  c: Context<{ Variables: PlayerVariables }>,
  body: TransferCreatePayload,
) {
  const player = c.get('player');
  const email = body.email.trim();
  const playerKey = typeof body.player_key === 'string' ? body.player_key.trim() : '';

  if (playerKey) {
    if (!PLAYER_KEY_HEX_RE.test(playerKey)) {
      return c.json({ error: 'Virheellinen tunniste' }, 400);
    }
    if ((await findPlayerIdByKey(db, playerKey)) !== player.playerId) {
      return c.json({ error: 'Virheellinen tunniste' }, 400);
    }
  }

  const { allowed, error } = isEmailRateLimited(email);
  if (!allowed) {
    return c.json({ error: error ?? 'Liian monta yritystä' }, 429);
  }

  const ticket = await writeAsCurrentPlayer(db, c.get('playerToken'), (trx, playerId) =>
    createTransferTicket(trx, playerId),
  );
  if (!ticket) return c.json({ error: 'Unauthorized' }, 401);

  const baseUrl = process.env.BASE_URL || 'https://sanakenno.fi';
  try {
    await sendTransferLink(email, ticket.ticket, baseUrl);
  } catch (err: unknown) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Transfer link email failed',
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return c.json(
      { error: 'Sähköpostin lähetys epäonnistui. Yritä hetken kuluttua uudelleen.' },
      502,
    );
  }

  recordEmailRateLimit(email);
  return c.json({ status: 'ok' }, 200);
}

/**
 * Mount chained player authentication routes under `/api/player`.
 */
export function createPlayerAuthRoutes(db: Kysely<Database>) {
  const authMiddleware = requirePlayerAuth(db);

  return new Hono<{ Variables: PlayerVariables }>()
    .post('/auth/init', initPlayerRateLimit, async (c) => {
      const { playerId, playerKey, token } = await runImmediateTransactionWithRetry(db, (trx) =>
        createPlayerIdentity(trx),
      );
      return c.json({ player_key: playerKey, token, player_id: playerId }, 200);
    })
    .post('/auth/transfer/ticket', authMiddleware, transferTicketRateLimit, async (c) => {
      const ticket = await writeAsCurrentPlayer(db, c.get('playerToken'), (trx, playerId) =>
        createTransferTicket(trx, playerId),
      );
      if (!ticket) return c.json({ error: 'Unauthorized' }, 401);
      return c.json(
        {
          ticket: ticket.ticket,
          code: ticket.code,
          expires_at: ticket.expiresAt,
        },
        200,
      );
    })
    .post(
      '/auth/transfer/create',
      authMiddleware,
      transferCreateRateLimit,
      zValidator('json', TransferCreatePayloadSchema, transferEmailErrorHook),
      (c) => handleTransferEmail(db, c, c.req.valid('json')),
    )
    .post(
      '/auth/transfer/use',
      transferUseRateLimit,
      zValidator(
        'json',
        TransferUsePayloadSchema,
        zodErrorHook((err) => ({
          error: err.issues[0]?.path[0] === 'token' ? 'Tunniste puuttuu' : 'Virheellinen pyyntö',
        })),
      ),
      async (c) => {
        const {
          token: rawToken,
          stats,
          puzzle_states: puzzleStates,
          quick_days: quickDays = [],
        } = c.req.valid('json');

        const ticket = await getTransferTicket(db, rawToken);
        if (ticket) {
          if (ticket.used_at !== null) {
            return c.json({ error: 'Tunniste on jo käytetty' }, 400);
          }
          if (Date.parse(ticket.expires_at) <= Date.now()) {
            return c.json({ error: 'Tunniste on vanhentunut' }, 400);
          }
        } else if ((await findPlayerIdByKey(db, rawToken)) === null) {
          return c.json({ error: 'Virheellinen tunniste' }, 400);
        }

        const authHeader = c.req.header('Authorization');
        let existingSessionToken: string | null = null;
        if (authHeader?.startsWith('Bearer ')) {
          existingSessionToken = authHeader.slice(7).trim();
        }

        const preloadedPuzzles = await preloadBulkPuzzleMeta(db, stats, puzzleStates);
        const quickGameFacts = await loadQuickGameFacts(
          db,
          quickDays.map((day) => day.date),
          getHelsinkiDateString(),
        );

        let result: {
          playerId: number;
          token: string;
          sessionCount: number;
          deviceKey: string | undefined;
        };
        try {
          result = await runImmediateTransactionWithRetry(db, async (trx) => {
            // Read again under the write lock: a rotation may have revoked it.
            const playerId = ticket
              ? ((await getTransferTicket(trx, ticket.id))?.player_id ?? null)
              : await findPlayerIdByKey(trx, rawToken);
            if (playerId === null) {
              throw new TransferTicketClaimError('Virheellinen tunniste');
            }
            if (ticket) {
              const nowMs = Date.now();
              if (Date.parse(ticket.expires_at) <= nowMs) {
                throw new TransferTicketClaimError('Tunniste on vanhentunut');
              }
              const claimed = await markTransferTicketUsed(
                trx,
                ticket.id,
                new Date(nowMs).toISOString(),
              );
              if (!claimed) {
                throw new TransferTicketClaimError('Tunniste on jo käytetty');
              }
            }
            await bulkUpsertLocalData(trx, playerId, stats, puzzleStates, preloadedPuzzles);
            await mergePlayerQuickDays(trx, playerId, quickDays, quickGameFacts);
            await cleanupExpiredPlayerSessions(trx);
            if (existingSessionToken) {
              const existingSession = await validatePlayerToken(trx, existingSessionToken);
              if (existingSession) {
                await carryOverSupporterOnTransfer(trx, existingSession.playerId, playerId);
              }
              await deletePlayerSession(trx, existingSessionToken);
            }
            const newToken = await createPlayerSession(trx, playerId);
            const count = await countActivePlayerSessions(trx, playerId);
            const deviceKey = ticket ? await createDeviceKey(trx, playerId) : undefined;
            return { playerId, token: newToken, sessionCount: count, deviceKey };
          });
        } catch (err) {
          if (err instanceof TransferTicketClaimError) {
            return c.json({ error: err.message }, 400);
          }
          throw err;
        }

        const playerData = await fetchPlayerData(db, result.playerId);
        return c.json(
          {
            token: result.token,
            player_id: result.playerId,
            session_count: result.sessionCount,
            player_key: result.deviceKey,
            ...playerData,
          },
          200,
        );
      },
    )
    .post(
      '/auth/device-key',
      authMiddleware,
      transferTicketRateLimit,
      zValidator(
        'json',
        DeviceKeyPayloadSchema,
        zodErrorHook(() => ({ error: 'Virheellinen pyyntö' })),
      ),
      async (c) => {
        const currentKey = c.req.valid('json').player_key;
        const currentToken = c.get('playerToken');
        const playerKey = await writeAsCurrentPlayer(db, currentToken, async (trx, playerId) => {
          const stillWorks = currentKey && (await findPlayerIdByKey(trx, currentKey)) === playerId;
          return stillWorks ? currentKey : await createDeviceKey(trx, playerId);
        });
        if (!playerKey) return c.json({ error: 'Unauthorized' }, 401);
        return c.json({ player_key: playerKey }, 200);
      },
    )
    .post('/auth/rotate', authMiddleware, async (c) => {
      const currentToken = c.get('playerToken');
      const newKey = await writeAsCurrentPlayer(db, currentToken, (trx, playerId) =>
        rotatePlayerKeyAndInvalidateOtherSessions(trx, playerId, currentToken),
      );
      if (!newKey) return c.json({ error: 'Unauthorized' }, 401);
      return c.json({ player_key: newKey }, 200);
    })
    .post('/auth/logout', authMiddleware, async (c) => {
      const currentToken = c.get('playerToken');
      await runSingleWriteWithRetry(() => deletePlayerSession(db, currentToken));
      return c.json({ status: 'ok' }, 200);
    })
    .get('/me', authMiddleware, async (c) => {
      const player = c.get('player');
      const currentToken = c.get('playerToken');
      const [, sessionCount] = await Promise.all([
        runSingleWriteWithRetry(() => extendPlayerSessionIfExpiring(db, currentToken)),
        countActivePlayerSessions(db, player.playerId),
      ]);
      return c.json({ player_id: player.playerId, session_count: sessionCount }, 200);
    });
}
