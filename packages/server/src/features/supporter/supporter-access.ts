/**
 * Whether supporter features are open. There is nothing to buy yet, so they are open only on
 * staging and where `SUPPORTER_PREVIEW=true` is set.
 */
export function isSupporterUnlocked(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.APP_ENV === 'staging' || env.SUPPORTER_PREVIEW === 'true';
}
