/** Addresses of the two games. */
export const QUICK_GAME_PATH = '/pikakenno';
export const DAILY_PATH = '/';
const SHORT_QUICK_GAME_PATH = '/pika';

export function isQuickGamePath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return path === QUICK_GAME_PATH || path === SHORT_QUICK_GAME_PATH;
}

/**
 * Go to another game without loading the app again. Safari reads the manifest only when a page
 * loads, so in its tabs the page is loaded, and the app can be installed from either game.
 */
export function openPath(path: string): void {
  if ((navigator as { standalone?: boolean }).standalone === false) {
    window.location.assign(path);
    return;
  }
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
