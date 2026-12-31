import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsModal } from '../../packages/web/src/features/modals/SettingsModal.js';
import { StartGameChoice } from '../../packages/web/src/features/modals/StartGameChoice.js';
import {
  openStartGame,
  setInstalledGame,
} from '../../packages/web/src/features/quick-game/start-game.js';
import { openPath } from '../../packages/web/src/features/quick-game/quick-game-route.js';
import { pwaOptions } from '../../packages/web/src/pwa.config.js';

const PIKAKENNO_APP = '/?app=pikakenno';
const address = () => window.location.pathname + window.location.search + window.location.hash;
/** Open the installed app, or a page in it, as a new window would. */
const launch = (url: string, type = 'navigate') => {
  window.sessionStorage.clear();
  window.history.replaceState(null, '', url);
  vi.spyOn(window.performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
  openStartGame();
  return address();
};
const choose = (game: string) => {
  render(<StartGameChoice />);
  fireEvent.click(screen.getByRole('radio', { name: game }));
  cleanup();
};
const setInstalled = (installed: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: installed && query === '(display-mode: standalone)' })),
  );

describe('The game that the installed app opens (Spec 123)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setInstalled(true);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('is the one it was installed from until the player chooses', () => {
    expect(launch('/')).toBe('/');
    expect(launch(PIKAKENNO_APP)).toBe('/pikakenno');
    render(<StartGameChoice />);
    expect(screen.getByRole('radio', { name: 'Pikakenno' })).toBeChecked();
  });

  it('is the chosen one, separately for the apps of the two games', () => {
    launch('/');
    choose('Pikakenno');
    expect(launch('/')).toBe('/pikakenno');
    launch(PIKAKENNO_APP);
    choose('Sanakenno');
    expect(launch(PIKAKENNO_APP)).toBe('/');
    expect(launch('/')).toBe('/pikakenno');
  });

  it('leaves reloads, links to a page and browser tabs alone', () => {
    launch('/');
    choose('Pikakenno');
    expect(launch('/', 'reload')).toBe('/');
    expect(launch('/', 'back_forward')).toBe('/');
    expect(launch('/?sync=abc')).toBe('/?sync=abc');
    expect(launch('/#/admin')).toBe('/#/admin');
    choose('Sanakenno');
    expect(launch('/pikakenno')).toBe('/pikakenno');
    launch('/');
    choose('Pikakenno');
    setInstalled(false);
    expect(launch('/')).toBe('/');
    expect(launch(PIKAKENNO_APP)).toBe('/');
  });

  it.each([
    ['an installed app', true, true, 1],
    ['an installed app while Pikakenno is closed', true, false, 0],
    ['a browser tab', false, true, 0],
  ])('can be chosen only in an installed app with both games: %s', (_n, installed, open, count) => {
    setInstalled(installed);
    render(<SettingsModal show onClose={() => undefined} quickGameOpen={open} />);
    expect(screen.queryAllByRole('radiogroup', { name: 'Aloituspeli' })).toHaveLength(count);
  });

  it('has the layouts of the keys in the settings of Sanakenno only, and the borders and the glow in Pikakenno', () => {
    const { rerender } = render(<SettingsModal show onClose={() => undefined} quickGameOpen />);
    const shown = () => [
      screen.queryAllByRole('radiogroup', { name: 'Pelipainikkeet' }).length,
      screen.queryAllByRole('switch', { name: /painikkeen .* reuna/ }).length,
      screen.queryAllByRole('radiogroup', { name: 'Kätisyys' }).length,
      screen.queryAllByRole('switch', { name: /Punainen hehku lopussa/ }).length,
    ];
    expect(shown()).toEqual([1, 0, 1, 0]);
    rerender(<SettingsModal show onClose={() => undefined} quickGameOpen inQuickGame />);
    expect(shown()).toEqual([0, 2, 1, 1]);
  });

  it('gives the browser the manifest of the game on screen', () => {
    document.head.innerHTML =
      '<link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Sanakenno">';
    const seen = () => [
      document.querySelector('link')!.getAttribute('href'),
      document.querySelector('meta')!.getAttribute('content'),
    ];
    setInstalledGame('pikakenno');
    expect(seen()).toEqual(['/pikakenno.webmanifest', 'Pikakenno']);
    setInstalledGame('sanakenno');
    expect(seen()).toEqual(['/manifest.webmanifest', 'Sanakenno']);
    document.head.innerHTML = '';
  });

  it.each([
    ['/pikakenno', '/pikakenno.webmanifest'],
    ['/pika/', '/pikakenno.webmanifest'],
    ['/', undefined],
    ['/pikakenno2', undefined],
  ])('has the manifest of the game first while %s loads', (path, first) => {
    window.history.replaceState(null, '', path);
    document.head.innerHTML = '';
    const page = readFileSync('packages/web/index.html', 'utf8');
    expect(page.split('</head>')[0]).toContain('<script src="/install-manifest.js"></script>');
    new Function(readFileSync('packages/web/public/install-manifest.js', 'utf8'))();
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(first);
    document.head.innerHTML = '';
  });

  it('loads the page when the game changes in a Safari tab, and only there', () => {
    const push = vi.spyOn(window.history, 'pushState');
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign }, history: window.history });
    vi.stubGlobal('navigator', { standalone: false });
    openPath('/pikakenno');
    expect(assign).toHaveBeenCalledWith('/pikakenno');
    expect(push).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    openPath('/pikakenno');
    expect(push).toHaveBeenCalledOnce();
  });

  it('has a manifest like the main one but for its name and start', () => {
    const { id, ...own } = JSON.parse(
      readFileSync('packages/web/public/pikakenno.webmanifest', 'utf8'),
    ) as Record<string, unknown> & { icons: Array<{ src: string }> };
    const main = pwaOptions.manifest as unknown as typeof own;
    expect(id).toBe('/pikakenno');
    expect(own).toEqual({
      ...main,
      name: 'Pikakenno',
      short_name: 'Pikakenno',
      description: 'Suomalainen sanapeli kelloa vastaan',
      start_url: PIKAKENNO_APP,
      icons: main.icons.map((icon) => ({ ...icon, src: `/${icon.src}` })),
    });
  });
});
