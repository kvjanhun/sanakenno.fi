import { zValidator } from '@hono/zod-validator';
import {
  ExtraWordsSyncSchema,
  SyncPreferencesPayloadSchema,
  SyncProgressPayloadSchema,
} from '@sanakenno/shared';
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { runImmediateTransactionWithRetry } from '../../db/connection.js';
import type { Database } from '../../db/schema.js';
import { zodErrorHook } from '../../lib/zod-validator.js';
import { requirePlayerAuth, type PlayerVariables } from '../player-auth/player-auth.middleware.js';
import { getPuzzleForSync } from '../puzzle/puzzle.queries.js';
import { isSupporterUnlocked } from '../supporter/supporter-access.js';
import { syncExtraWords } from './extra-words.queries.js';
import {
  fetchPlayerData,
  upsertCanonicalPuzzleProgress,
  upsertPlayerPreferences,
} from './player-sync.queries.js';

/**
 * Mount chained `/api/player/sync` routes for pulling and pushing player progress.
 */
export function createPlayerSyncRoutes(db: Kysely<Database>) {
  const authMiddleware = requirePlayerAuth(db);

  return new Hono<{ Variables: PlayerVariables }>()
    .get('/', authMiddleware, async (c) => {
      const player = c.get('player');
      const data = await fetchPlayerData(db, player.playerId);
      return c.json(data, 200);
    })
    .post(
      '/progress',
      authMiddleware,
      zValidator('json', SyncProgressPayloadSchema, zodErrorHook('Virheellinen pyyntö')),
      async (c) => {
        const player = c.get('player');
        const payload = c.req.valid('json');
        const puzzle = await getPuzzleForSync(db, payload.puzzle_number);

        const { state, statsRecord } = await runImmediateTransactionWithRetry(db, (trx) =>
          upsertCanonicalPuzzleProgress(trx, player.playerId, payload, puzzle),
        );

        return c.json(
          {
            status: 'synced' as const,
            state,
            ...(statsRecord ? { stats_record: statsRecord } : {}),
          },
          200,
        );
      },
    )
    .post(
      '/extra-words',
      authMiddleware,
      zValidator('json', ExtraWordsSyncSchema, zodErrorHook('Virheellinen pyyntö')),
      async (c) => {
        if (!isSupporterUnlocked()) return c.json({ error: 'Supporters only' }, 403);
        const player = c.get('player');
        const saved = await syncExtraWords(db, player.playerId, c.req.valid('json'));
        return c.json(saved, 200);
      },
    )
    .post(
      '/preferences',
      authMiddleware,
      zValidator('json', SyncPreferencesPayloadSchema, zodErrorHook('Virheellinen pyyntö')),
      async (c) => {
        const player = c.get('player');
        const incoming = c.req.valid('json');

        const result = await runImmediateTransactionWithRetry(db, (trx) =>
          upsertPlayerPreferences(trx, player.playerId, incoming),
        );

        return c.json(result, 200);
      },
    );
}
