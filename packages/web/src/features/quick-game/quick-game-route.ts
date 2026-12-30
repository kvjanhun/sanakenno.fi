/** Addresses of the two games. */
export const QUICK_GAME_PATH = '/pikakenno';
export const DAILY_PATH = '/';
const SHORT_QUICK_GAME_PATH = '/pika';

export function isQuickGamePath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return path === QUICK_GAME_PATH || path === SHORT_QUICK_GAME_PATH;
}

/** Go to another game without loading the app again. */
export function openPath(path: string): void {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
