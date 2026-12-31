import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { DAILY_PATH, QUICK_GAME_PATH } from './quick-game-route.js';

export type StartGame = 'sanakenno' | 'pikakenno';

/** In the start address of an app installed from Pikakenno (public/pikakenno.webmanifest). */
const INSTALLED_FROM_PARAM = 'app';
const INSTALLED_FROM_KEY = 'sanakenno_installed_from';

/** Whether the page runs as an installed app and not in a browser tab. */
export function isInstalledApp(): boolean {
  if ((window.navigator as { standalone?: boolean }).standalone === true) return true;
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  );
}

/** The game that this app was installed from, kept while the app is open. */
function installedFrom(): StartGame {
  try {
    if (window.sessionStorage.getItem(INSTALLED_FROM_KEY) === 'pikakenno') return 'pikakenno';
  } catch {
    // Without session storage only the start address tells it
  }
  return 'sanakenno';
}

/** An app installed from each game can be on the same device, and each has a choice of its own. */
const choiceKey = (from: StartGame): string => `sanakenno_start_game_${from}`;

/** The game that the installed app opens: the player's choice, or the one it was installed from. */
export function readStartGame(from: StartGame = installedFrom()): StartGame {
  const choice = loadFromStorage<string>(choiceKey(from));
  return choice === 'sanakenno' || choice === 'pikakenno' ? choice : from;
}

export const saveStartGame = (game: StartGame): void =>
  saveToStorage(choiceKey(installedFrom()), game);

/** Whether the page was loaded again, or returned to, instead of the app being opened. */
function isReturn(): boolean {
  const [entry] = window.performance.getEntriesByType?.('navigation') ?? [];
  const type = (entry as PerformanceNavigationTiming | undefined)?.type;
  return type === 'reload' || type === 'back_forward';
}

/**
 * Before the first render of an installed app, put the address of the chosen game in place of the
 * start address. A link to a certain page, a sync link and a reload stay as they are.
 */
export function openStartGame(): void {
  const { pathname, search, hash } = window.location;
  const params = new URLSearchParams(search);
  const from: StartGame =
    params.get(INSTALLED_FROM_PARAM) === 'pikakenno' ? 'pikakenno' : 'sanakenno';
  params.delete(INSTALLED_FROM_PARAM);
  if (pathname !== DAILY_PATH || hash !== '' || params.toString() !== '') return;
  if (!isInstalledApp() || (from === 'sanakenno' && isReturn())) {
    if (search !== '') window.history.replaceState(null, '', DAILY_PATH);
    return;
  }
  try {
    window.sessionStorage.setItem(INSTALLED_FROM_KEY, from);
  } catch {
    // The choice in the settings is then the one of Sanakenno's app
  }
  const path = readStartGame(from) === 'pikakenno' ? QUICK_GAME_PATH : DAILY_PATH;
  if (path !== pathname || search !== '') window.history.replaceState(null, '', path);
}

/** Let the browser install the app under the name and start address of the game on screen. */
export function setInstalledGame(game: StartGame): void {
  const isQuickGame = game === 'pikakenno';
  document
    .querySelector('link[rel="manifest"]')
    ?.setAttribute('href', isQuickGame ? '/pikakenno.webmanifest' : '/manifest.webmanifest');
  document
    .querySelector('meta[name="apple-mobile-web-app-title"]')
    ?.setAttribute('content', isQuickGame ? 'Pikakenno' : 'Sanakenno');
}
