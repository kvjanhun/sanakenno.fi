/**
 * Whether supporter features are open. There is nothing to buy yet, so they are open only where
 * `SUPPORTER_PREVIEW=true` is set, and nothing in the games mentions them elsewhere.
 */
export function isSupporterUnlocked(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SUPPORTER_PREVIEW === 'true';
}

/**
 * Whether choosing a color is only for supporters and closed here. `THEME_LOCK=true` turns the lock
 * on, which has to wait for buying: until then nobody could get their color back.
 */
export function areThemesLocked(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.THEME_LOCK === 'true' && !isSupporterUnlocked(env);
}
