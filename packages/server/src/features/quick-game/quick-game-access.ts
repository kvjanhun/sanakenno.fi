/**
 * Whether Pikakenno is open. It is free and open to everyone. `QUICK_GAME_OPEN=false` closes it if
 * something goes wrong.
 */
export function isQuickGameOpen(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.QUICK_GAME_OPEN !== 'false';
}
