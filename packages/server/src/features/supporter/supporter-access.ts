import type { Context } from 'hono';
import type { Kysely } from 'kysely';
import type { Database } from '../../db/schema.js';
import { extractOptionalPlayer } from '../player-auth/player-auth.middleware.js';
import { isCheckoutAvailable } from './payment-provider.js';
import { getPlayerSupporterSince } from './supporter.queries.js';

/**
 * Whether supporter features are opened globally by environment preview (`SUPPORTER_PREVIEW=true`).
 */
export function isSupporterUnlocked(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SUPPORTER_PREVIEW === 'true';
}

/**
 * Resolve supporter access from either `SUPPORTER_PREVIEW=true` or an authenticated player's
 * permanent `players.supporter_since` entitlement.
 */
export async function resolveSupporterAccess(
  db: Kysely<Database>,
  c: Context,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ unlocked: boolean; supporterSince: string | null; playerId: number | null }> {
  const player = await extractOptionalPlayer(db, c);
  const supporterSince = player ? await getPlayerSupporterSince(db, player.playerId) : null;
  return {
    unlocked: isSupporterUnlocked(env) || supporterSince !== null,
    supporterSince,
    playerId: player?.playerId ?? null,
  };
}

/** Check supporter access for an already-authenticated player ID. */
export async function isPlayerSupporter(
  db: Kysely<Database>,
  playerId: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (isSupporterUnlocked(env)) return true;
  return (await getPlayerSupporterSince(db, playerId)) !== null;
}

/**
 * Whether non-free palettes are locked for this player.
 * Active for non-supporters whenever `THEME_LOCK=true` or checkout is configured (unless `THEME_LOCK=false`).
 */
export function areThemesLocked(unlocked = false, env: NodeJS.ProcessEnv = process.env): boolean {
  if (unlocked) return false;
  return env.THEME_LOCK === 'true' || (isCheckoutAvailable(env) && env.THEME_LOCK !== 'false');
}
