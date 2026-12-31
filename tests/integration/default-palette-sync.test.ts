// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerPreferences } from '@sanakenno/shared';
import { createTestHarness } from '../../packages/server/src/testing.js';

const PALETTE_KEY = 'sanakenno_theme_id';
const UPDATED_AT_KEY = 'sanakenno_preferences_updated_at';
const PLAYER_KEY = 'sanakenno_player_key';

type Stores = Awaited<ReturnType<typeof loadStores>>;

/** A fresh copy of the web stores over the current `localStorage`, as after opening the app. */
async function loadStores() {
  vi.resetModules();
  const { usePaletteStore } =
    await import('../../packages/web/src/features/theme/usePaletteStore.js');
  const { useThemePreferenceStore } =
    await import('../../packages/web/src/features/theme/useThemePreferenceStore.js');
  const { useDisplaySettingsStore } =
    await import('../../packages/web/src/features/theme/useDisplaySettingsStore.js');
  const { useAuthStore } =
    await import('../../packages/web/src/features/player-sync/useAuthStore.js');
  return {
    palette: usePaletteStore,
    scheme: useThemePreferenceStore,
    display: useDisplaySettingsStore,
    auth: useAuthStore,
  };
}

/** One browser: its own `localStorage` contents, swapped in while the device is in use. */
class Device {
  private storage: Record<string, string>;
  constructor(storage: Record<string, unknown> = {}) {
    this.storage = Object.fromEntries(
      Object.entries(storage).map(([key, value]) => [key, JSON.stringify(value)]),
    );
  }

  /** Open the app, let `act` use it, wait for its requests, and close it. */
  async open(act: (stores: Stores) => void | Promise<void> = () => {}): Promise<string> {
    window.localStorage.clear();
    for (const [key, value] of Object.entries(this.storage)) localStorage.setItem(key, value);
    const stores = await loadStores();
    // The app saves preferences in the background, so keep hold of each save to wait for it.
    const saves: Promise<void>[] = [];
    const { syncPreferences } = stores.auth.getState();
    stores.auth.setState({
      syncPreferences: () => {
        const save = syncPreferences();
        saves.push(save);
        return save;
      },
    });
    await act(stores);
    while (saves.length > 0) await saves.shift();
    this.storage = { ...window.localStorage };
    expect(document.documentElement.getAttribute('data-palette')).toBe(
      stores.palette.getState().themeId,
    );
    return stores.palette.getState().themeId;
  }

  /** Open the app and sync as every start does. Returns the palette on screen. */
  start(): Promise<string> {
    return this.open(({ auth }) => auth.getState().initialize());
  }

  read(key: string): unknown {
    return this.storage[key] === undefined ? null : JSON.parse(this.storage[key]);
  }
}

describe('Palette and display settings across devices (web stores against the real server)', () => {
  let harness: Awaited<ReturnType<typeof createTestHarness>>;
  let token: string;
  let playerKey: string;
  let requests = 0;
  let saves = 0;

  beforeEach(async () => {
    harness = await createTestHarness();
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/sync/preferences')) saves++;
      // Each request has its own address, so many device starts do not hit the rate limits.
      const headers = new Headers(init?.headers);
      headers.set('x-forwarded-for', `203.0.113.${++requests}`);
      const res = await harness.app.request(String(input), { ...init, headers });
      if (!res.ok) throw new Error(`${String(input)} answered ${res.status}`);
      return res;
    });
    const res = await harness.client.api.player.auth.init.$post(undefined, {
      headers: { 'x-forwarded-for': `203.0.113.${++requests}` },
    });
    expect(res.status).toBeLessThan(300);
    ({ token, player_key: playerKey } = (await res.json()) as {
      token: string;
      player_key: string;
    });
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    await harness.destroy();
  });

  /** Save preferences directly. Without the mark and time, this is what an old app version sends. */
  async function savePreferences(prefs: PlayerPreferences): Promise<void> {
    const res = await harness.client.api.player.sync.preferences.$post(
      { json: prefs },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(res.status).toBe(200);
  }

  async function savedRow(): Promise<string | null> {
    const row = await harness.db
      .selectFrom('players')
      .select('preferences')
      .executeTakeFirstOrThrow();
    return row.preferences;
  }

  async function saved(): Promise<PlayerPreferences> {
    return JSON.parse((await savedRow()) ?? 'null') as PlayerPreferences;
  }

  const paired = (extra: Record<string, unknown> = {}) =>
    new Device({ [PLAYER_KEY]: playerKey, ...extra });

  const oldHehkuDevice = () =>
    paired({ [PALETTE_KEY]: 'hehku', [UPDATED_AT_KEY]: '2026-01-01T00:00:00.000Z' });

  it.each([
    ['hehku', 'moni'],
    ['meri', 'meri'],
  ] as const)('starts with %s on the server as %s and saves nothing', async (themeId, shown) => {
    await savePreferences({
      themeId,
      themePreference: 'dark',
      updated_at: '2026-01-01T00:00:00.000Z',
    });
    const before = await savedRow();

    const fresh = paired();
    const used = paired({ [PALETTE_KEY]: themeId, [UPDATED_AT_KEY]: '2026-01-01T00:00:00.000Z' });
    for (const device of [fresh, used]) {
      expect(await device.start()).toBe(shown);
      expect(await device.start()).toBe(shown);
      expect(device.read(PALETTE_KEY)).toBe(themeId);
      expect(device.read(UPDATED_AT_KEY)).toBe('2026-01-01T00:00:00.000Z');
    }
    expect(await savedRow()).toBe(before);
  });

  it('brings a color added with the rank colors to a linked device (Spec 103)', async () => {
    const [a, b] = [paired(), paired()];
    await a.open(({ palette }) => palette.getState().setThemeId('kanerva'));
    expect(await saved()).toMatchObject({ themeId: 'kanerva', themeChosen: true });
    expect(await b.start()).toBe('kanerva');
  });

  it('brings a Hehku chosen on one device to a device that updates later', async () => {
    await savePreferences({ themeId: 'hehku', updated_at: '2026-01-01T00:00:00.000Z' });
    const a = oldHehkuDevice();
    const b = oldHehkuDevice();

    expect(await a.start()).toBe('moni');
    expect(await a.open(({ palette }) => palette.getState().setThemeId('hehku'))).toBe('hehku');
    expect(await saved()).toMatchObject({ themeId: 'hehku', themeChosen: true });

    expect(await b.start()).toBe('hehku');
    expect(await b.start()).toBe('hehku');
    expect(await a.start()).toBe('hehku');
  });

  it('keeps the chosen Hehku when the later device goes dark before its first sync', async () => {
    await savePreferences({ themeId: 'hehku', updated_at: '2026-01-01T00:00:00.000Z' });
    const a = oldHehkuDevice();
    const b = oldHehkuDevice();
    await a.start();
    await a.open(({ palette }) => palette.getState().setThemeId('hehku'));

    const shown = await b.open(async ({ scheme, auth }) => {
      scheme.getState().setPreference('dark');
      await auth.getState().initialize();
    });
    expect(shown).toBe('hehku');
    expect(await saved()).toMatchObject({
      themeId: 'hehku',
      themeChosen: true,
      themePreference: 'dark',
    });
    for (const device of [a, b, a]) expect(await device.start()).toBe('hehku');
    expect(a.read('sanakenno_theme_preference')).toBe('dark');
  });

  it('shares a Hehku chosen offline although another device saved dark mode after it', async () => {
    await savePreferences({ themeId: 'hehku', updated_at: '2026-01-01T00:00:00.000Z' });
    const a = paired({
      [PALETTE_KEY]: 'hehku',
      sanakenno_theme_chosen: true,
      [UPDATED_AT_KEY]: '2026-02-01T00:00:00.000Z',
    });
    const b = oldHehkuDevice();
    await b.open(({ scheme }) => scheme.getState().setPreference('dark'));
    expect(await saved()).not.toHaveProperty('themeChosen');

    expect(await a.start()).toBe('hehku');
    expect(a.read('sanakenno_theme_preference')).toBe('dark');
    expect(await saved()).toMatchObject({ themeId: 'hehku', themeChosen: true });
    expect(await b.start()).toBe('hehku');
  });

  it.each(['moni', 'hehku'] as const)(
    'keeps a chosen %s when an old version saves its default Hehku',
    async (chosen) => {
      const a = paired();
      await a.start();
      await a.open(({ palette }) => palette.getState().setThemeId(chosen));

      await savePreferences({
        themeId: 'hehku',
        themePreference: 'dark',
        updated_at: '2099-01-01T00:00:00.000Z',
      });
      expect(await saved()).toMatchObject({
        themeId: chosen,
        themeChosen: true,
        themePreference: 'dark',
      });
      expect(await a.start()).toBe(chosen);
      expect(await oldHehkuDevice().start()).toBe(chosen);

      // The old device is updated: it stored its own Hehku with the time of its last save.
      const updated = paired({
        [PALETTE_KEY]: 'hehku',
        [UPDATED_AT_KEY]: '2099-01-01T00:00:00.000Z',
      });
      expect(await updated.start()).toBe(chosen);
    },
  );

  it('lets a choice made in an old version through, without the earlier mark', async () => {
    const a = paired();
    await a.open(async ({ palette, auth }) => {
      await auth.getState().initialize();
      palette.getState().setThemeId('hehku');
    });
    await savePreferences({ themeId: 'meri', updated_at: '2099-01-01T00:00:00.000Z' });

    expect(await saved()).toEqual({
      themeId: 'meri',
      themeChosenAt: '2099-01-01T00:00:00.000Z',
      updated_at: '2099-01-01T00:00:00.000Z',
    });
    expect(await a.start()).toBe('meri');
    expect(a.read('sanakenno_theme_chosen')).toBeNull();
  });

  it.each(['moni', 'meri'] as const)(
    'keeps a new Hehku when another device on %s saves dark mode before it syncs',
    async (before) => {
      const a = paired();
      await a.start();
      await a.open(({ palette }) => palette.getState().setThemeId(before));
      const b = paired();
      // Stored by a version without the time of the pick, and saved once more since.
      const c = paired({
        [PALETTE_KEY]: before,
        [UPDATED_AT_KEY]: '2026-01-01T00:00:00.000Z',
      });
      expect(await b.start()).toBe(before);

      await a.open(({ palette }) => palette.getState().setThemeId('hehku'));
      for (const device of [b, c]) {
        // Open since before the pick, so it saves without having seen it.
        await device.open(({ scheme }) => scheme.getState().setPreference('dark'));
        expect(await saved()).toMatchObject({
          themeId: 'hehku',
          themeChosen: true,
          themePreference: 'dark',
        });
      }
      for (const device of [a, b, c]) expect(await device.start()).toBe('hehku');
    },
  );

  it('keeps a Hehku picked offline before an old version saved over a chosen moni', async () => {
    await savePreferences({ themeId: 'moni', updated_at: '2026-01-01T00:00:00.000Z' });
    await savePreferences({
      themeId: 'hehku',
      themePreference: 'dark',
      updated_at: '2026-03-01T00:00:00.000Z',
    });
    const a = paired({
      [PALETTE_KEY]: 'hehku',
      sanakenno_theme_chosen: true,
      sanakenno_theme_chosen_at: '2026-02-01T00:00:00.000Z',
      [UPDATED_AT_KEY]: '2026-02-01T00:00:00.000Z',
    });
    expect(await a.start()).toBe('hehku');
    expect(await saved()).toMatchObject({ themeId: 'hehku', themeChosen: true });
    expect(await paired().start()).toBe('hehku');
  });

  it('does not pass the mark of a chosen palette on to an unmarked Hehku saved out of order', async () => {
    await savePreferences({
      themeId: 'meri',
      themeChosen: true,
      themeChosenAt: '2026-01-01T00:00:00.000Z',
      themePreference: 'dark',
      updated_at: '2026-03-01T00:00:00.000Z',
    });
    await savePreferences({ themeId: 'hehku', updated_at: '2026-02-01T00:00:00.000Z' });

    expect(await saved()).toEqual({
      themeId: 'hehku',
      themeChosenAt: '2026-02-01T00:00:00.000Z',
      themePreference: 'dark',
      updated_at: '2026-03-01T00:00:00.000Z',
    });
    expect(await paired().start()).toBe('moni');
  });

  it('keeps an earlier palette that arrives after a newer save without one', async () => {
    await savePreferences({ themePreference: 'dark', updated_at: '2026-03-01T00:00:00.000Z' });
    await savePreferences({
      themeId: 'meri',
      themePreference: 'light',
      updated_at: '2026-02-01T00:00:00.000Z',
    });
    expect(await saved()).toEqual({
      themeId: 'meri',
      themeChosenAt: '2026-02-01T00:00:00.000Z',
      themePreference: 'dark',
      updated_at: '2026-03-01T00:00:00.000Z',
    });
  });

  it('leaves the palette out when a player on the default switches to dark mode', async () => {
    const device = paired();
    await device.start();
    const shown = await device.open(({ scheme }) => scheme.getState().setPreference('dark'));
    expect(shown).toBe('moni');
    expect(await saved()).toMatchObject({ themePreference: 'dark' });
    expect(await saved()).not.toHaveProperty('themeId');
    expect(await saved()).not.toHaveProperty('themeChosen');
    expect(device.read(PALETTE_KEY)).toBeNull();
    expect(device.read('sanakenno_theme_chosen')).toBeNull();
  });

  describe('display settings (Spec 102)', () => {
    const DEFAULTS = {
      controlLayout: 'below',
      colorIcons: true,
      rankBar: false,
      leftHanded: false,
      lastSecondsGlow: true,
      acceptBorder: true,
      deleteBorder: true,
    };
    const shown = async (device: Device) => {
      let result = {};
      await device.open(async ({ auth, display }) => {
        await auth.getState().initialize();
        const settings = display.getState() as unknown as Record<string, unknown>;
        result = Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, settings[key]]));
      });
      return result;
    };

    it('brings each choice to the other devices and saves nothing for defaults', async () => {
      const [a, b] = [paired(), paired()];
      expect(await shown(a)).toEqual(DEFAULTS);
      expect(await shown(b)).toEqual(DEFAULTS);
      expect(await savedRow()).toBeNull();

      await a.open(({ display }) => display.getState().setControlLayout('side'));
      // Open since before that choice, so it saves without having seen it
      await b.open(({ display }) => display.getState().setColorIcons(false));
      const both = { ...DEFAULTS, controlLayout: 'side', colorIcons: false };
      expect(await shown(a)).toEqual(both);
      saves = 0;
      for (const device of [a, b, paired()]) expect(await shown(device)).toEqual(both);
      expect(saves).toBe(0);
    });

    it('brings the left hand to the other devices, and back to the right again', async () => {
      const [a, b] = [paired(), paired()];
      await a.open(({ display }) => display.getState().setLeftHanded(true));
      expect(await shown(b)).toEqual({ ...DEFAULTS, leftHanded: true });
      await b.open(({ display }) => display.getState().setLeftHanded(false));
      expect(await shown(a)).toEqual(DEFAULTS);
    });

    it('brings the glow of the last seconds that was turned off to the other devices', async () => {
      const [a, b] = [paired(), paired()];
      await a.open(({ display }) => display.getState().setLastSecondsGlow(false));
      expect(await shown(b)).toEqual({ ...DEFAULTS, lastSecondsGlow: false });
    });

    it('brings each border of Pikakenno that was turned off to the other devices', async () => {
      const [a, b] = [paired(), paired()];
      await a.open(({ display }) => display.getState().setAcceptBorder(false));
      expect(await shown(b)).toEqual({ ...DEFAULTS, acceptBorder: false });
      await b.open(({ display }) => display.getState().setDeleteBorder(false));
      expect(await shown(a)).toEqual({ ...DEFAULTS, acceptBorder: false, deleteBorder: false });
    });

    it('lets the choice made last win, also when it arrives first', async () => {
      const offline = paired({
        sanakenno_control_layout: 'word',
        sanakenno_display_chosen_at: { controlLayout: '2026-01-02T00:00:00.000Z' },
      });
      const untimed = paired({ sanakenno_control_layout: 'below', sanakenno_rank_bar: true });
      const a = paired();
      await a.open(({ display }) => display.getState().setControlLayout('side'));

      const result = { ...DEFAULTS, controlLayout: 'side', rankBar: true };
      expect(await shown(offline)).toMatchObject({ controlLayout: 'side' });
      expect(await shown(untimed)).toEqual(result);
      expect(await shown(a)).toEqual(result);
    });

    it('sends a choice made before the player had any saved preferences', async () => {
      const device = paired({
        sanakenno_control_layout: 'word',
        sanakenno_display_chosen_at: { controlLayout: '2026-01-02T00:00:00.000Z' },
      });
      await device.start();
      expect(await shown(paired())).toEqual({ ...DEFAULTS, controlLayout: 'word' });
    });

    it('keeps the newer choice when an older one reaches the server after it', async () => {
      const save = (value: 'side' | 'word', chosenAt: string, updated_at: string) =>
        savePreferences({ display: { controlLayout: { value, chosenAt } }, updated_at });
      const [T1, T2] = ['2026-01-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z'];
      await save('side', T2, T1);
      await save('word', T1, T2); // a newer save with an older choice
      expect((await saved()).display?.controlLayout?.value).toBe('side');
      await save('word', '2026-03-01T00:00:00.000Z', T1); // an older save with a newer choice
      expect((await saved()).display?.controlLayout?.value).toBe('word');
    });

    it('ignores a layout that only a newer app version knows', async () => {
      const device = paired({ sanakenno_control_layout: 'side' });
      await device.open(({ display }) =>
        display.getState().setLocal({
          controlLayout: { value: 'left' as 'side', chosenAt: '2026-01-01T00:00:00.000Z' },
          rankBar: { value: true, chosenAt: '2026-01-01T00:00:00.000Z' },
        }),
      );
      expect(await shown(device)).toEqual({ ...DEFAULTS, controlLayout: 'side', rankBar: true });
    });

    it('does not bring back an old mode or color with a new layout', async () => {
      const a = paired();
      const b = paired();
      await a.open(({ scheme }) => scheme.getState().setPreference('light'));
      await b.start();
      await a.open(({ scheme, palette }) => {
        scheme.getState().setPreference('dark');
        palette.getState().setThemeId('meri');
      });

      await b.open(({ display }) => display.getState().setControlLayout('word'));
      expect(await saved()).toMatchObject({
        themeId: 'meri',
        themePreference: 'dark',
        display: { controlLayout: { value: 'word' } },
      });
      expect(await b.start()).toBe('meri');
      expect(b.read('sanakenno_theme_preference')).toBe('dark');
    });

    it('keeps the choices when an app version without them saves', async () => {
      await paired().open(({ display }) => display.getState().setColorIcons(false));
      await savePreferences({ themePreference: 'dark', updated_at: '2099-01-01T00:00:00.000Z' });
      expect(await saved()).toMatchObject({
        themePreference: 'dark',
        display: { colorIcons: { value: false } },
      });
    });
  });
});
