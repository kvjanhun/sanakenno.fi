import { randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';

export interface SupporterPaymentRecord {
  provider: string;
  providerPaymentId: string;
  playerId: number;
  amountCents: number | null;
  currency: string | null;
  status: 'completed' | 'refunded';
}

/** Return the timestamp when permanent supporter access started for a player, or null. */
export async function getPlayerSupporterSince(
  db: Kysely<Database>,
  playerId: number,
): Promise<string | null> {
  const row = await db
    .selectFrom('players')
    .select('supporter_since')
    .where('id', '=', playerId)
    .executeTakeFirst();
  return row?.supporter_since ?? null;
}

/**
 * Record a completed or refunded payment idempotently and reconcile `players.supporter_since`.
 * Existing payments always reconcile against their stored owner (`existing.player_id`) so
 * replays and refunds stay accurate even after device pairing reassigns payments.
 * A refund clears `supporter_since` only when no other completed payment remains for the owner.
 */
export async function recordSupporterPayment(
  trx: Kysely<Database>,
  event: SupporterPaymentRecord,
): Promise<{ playerFound: boolean; supporterSince: string | null }> {
  const existing = await trx
    .selectFrom('player_payments')
    .select(['id', 'player_id', 'status'])
    .where('provider', '=', event.provider)
    .where('provider_payment_id', '=', event.providerPaymentId)
    .executeTakeFirst();

  if (existing) {
    const ownerId = Number(existing.player_id);
    if (existing.status === event.status) {
      return { playerFound: true, supporterSince: await getPlayerSupporterSince(trx, ownerId) };
    }
    if (existing.status === 'completed' && event.status === 'refunded') {
      await trx
        .updateTable('player_payments')
        .set({ status: 'refunded' })
        .where('id', '=', existing.id)
        .execute();
      const remainingCompleted = await trx
        .selectFrom('player_payments')
        .select('id')
        .where('player_id', '=', ownerId)
        .where('status', '=', 'completed')
        .executeTakeFirst();
      if (!remainingCompleted) {
        await trx
          .updateTable('players')
          .set({
            supporter_since: null,
            updated_at: sql<string>`datetime('now')`,
          })
          .where('id', '=', ownerId)
          .execute();
      }
    }
    return { playerFound: true, supporterSince: await getPlayerSupporterSince(trx, ownerId) };
  }

  const player = await trx
    .selectFrom('players')
    .select(['id', 'supporter_since'])
    .where('id', '=', event.playerId)
    .executeTakeFirst();
  if (!player) {
    return { playerFound: false, supporterSince: null };
  }

  await trx
    .insertInto('player_payments')
    .values({
      id: randomUUID(),
      player_id: event.playerId,
      provider: event.provider,
      provider_payment_id: event.providerPaymentId,
      amount_cents: event.amountCents,
      currency: event.currency,
      status: event.status,
    })
    .execute();

  if (event.status === 'completed') {
    await trx
      .updateTable('players')
      .set({
        supporter_since: sql<string>`COALESCE(supporter_since, datetime('now'))`,
        updated_at: sql<string>`datetime('now')`,
      })
      .where('id', '=', event.playerId)
      .execute();
  } else {
    const remainingCompleted = await trx
      .selectFrom('player_payments')
      .select('id')
      .where('player_id', '=', event.playerId)
      .where('status', '=', 'completed')
      .executeTakeFirst();
    if (!remainingCompleted) {
      await trx
        .updateTable('players')
        .set({
          supporter_since: null,
          updated_at: sql<string>`datetime('now')`,
        })
        .where('id', '=', event.playerId)
        .execute();
    }
  }

  const updated = await getPlayerSupporterSince(trx, event.playerId);
  return { playerFound: true, supporterSince: updated };
}

/**
 * Preserve supporter entitlement when a linking device already belongs to a supporter
 * and pairs into a target player that is not yet one. Transfers payments to `toPlayerId`
 * and clears `fromPlayerId`'s `supporter_since` so one purchase belongs to one player.
 */
export async function carryOverSupporterOnTransfer(
  trx: Kysely<Database>,
  fromPlayerId: number,
  toPlayerId: number,
): Promise<void> {
  if (fromPlayerId === toPlayerId) return;

  const [fromPlayer, toPlayer] = await Promise.all([
    trx
      .selectFrom('players')
      .select('supporter_since')
      .where('id', '=', fromPlayerId)
      .executeTakeFirst(),
    trx
      .selectFrom('players')
      .select('supporter_since')
      .where('id', '=', toPlayerId)
      .executeTakeFirst(),
  ]);

  if (!fromPlayer?.supporter_since || !toPlayer || toPlayer.supporter_since) {
    return;
  }

  await trx
    .updateTable('players')
    .set({
      supporter_since: fromPlayer.supporter_since,
      updated_at: sql<string>`datetime('now')`,
    })
    .where('id', '=', toPlayerId)
    .execute();

  await trx
    .updateTable('player_payments')
    .set({ player_id: toPlayerId })
    .where('player_id', '=', fromPlayerId)
    .execute();

  await trx
    .updateTable('players')
    .set({
      supporter_since: null,
      updated_at: sql<string>`datetime('now')`,
    })
    .where('id', '=', fromPlayerId)
    .execute();
}
