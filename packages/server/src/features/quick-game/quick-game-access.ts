/**
 * Whether Pikakenno is open. It is free, so it does not depend on the supporter features. It is
 * open on staging and where `QUICK_GAME_OPEN=true` is set.
 */
export function isQuickGameOpen(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.APP_ENV === 'staging' || env.QUICK_GAME_OPEN === 'true';
}
