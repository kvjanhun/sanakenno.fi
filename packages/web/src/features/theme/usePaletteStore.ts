import { create } from 'zustand';
import { resolveThemeId, THEME_IDS, type PalettePreference, type ThemeId } from '@sanakenno/shared';
import {
  getRawStorage,
  loadFromStorage,
  removeFromStorage,
  saveToStorage,
} from '../gameplay/storage.js';
import {
  notifyPreferenceChanged,
  stampPreferencesChanged,
  THEME_CHOSEN_AT_STORAGE_KEY,
} from './preference-sync.js';
import { rankFill } from './rank-colors.js';

export const PALETTE_STORAGE_KEY = 'sanakenno_palette';
export const THEME_ID_STORAGE_KEY = 'sanakenno_theme_id';
/** Whether choosing a color was locked in the last answer of the server. */
export const THEMES_LOCKED_STORAGE_KEY = 'sanakenno_themes_locked';
/** Marks the stored palette as the player's own choice. */
export const THEME_CHOSEN_STORAGE_KEY = 'sanakenno_theme_chosen';

export const PALETTE_LABELS: Record<ThemeId, string> = {
  aamu: 'Keltainen',
  yo: 'Sininen',
  meri: 'Turkoosi',
  metsa: 'Vihreä',
  ruusu: 'Pinkki',
  puolukka: 'Punainen',
  hehku: 'Oranssi',
  kanerva: 'Violetti',
  mono: 'Hiili',
  moni: 'Pelin mukaan',
};

/** The palette whose color follows the rank on screen, or the time in Pikakenno. All others have one accent. */
export const RANK_THEME_ID = 'moni' satisfies ThemeId;
export type AccentThemeId = Exclude<ThemeId, typeof RANK_THEME_ID>;

/** The rank that each own color comes from. `mono` is no rank's color, but has the most contrast. */
const OWN_COLOR_RANKS = {
  aamu: 'Etsi sanoja!',
  yo: 'Hyvä alku',
  meri: 'Nyt mennään!',
  metsa: 'Onnistuja',
  ruusu: 'Sanavalmis',
  puolukka: 'Sanataituri',
  hehku: 'Ällistyttävä',
  kanerva: 'Täysi kenno',
} as const satisfies Record<Exclude<AccentThemeId, 'mono'>, string>;

/** The swatches: the colors of the ranks from the lowest to the highest, and then `mono`. */
export const ACCENT_THEME_IDS = [
  ...(Object.keys(OWN_COLOR_RANKS) as (keyof typeof OWN_COLOR_RANKS)[]),
  'mono',
] as const satisfies readonly AccentThemeId[];

export function isAccentTheme(id: ThemeId | null): id is AccentThemeId {
  return (ACCENT_THEME_IDS as readonly (ThemeId | null)[]).includes(id);
}

/** The color of a swatch: the center cell that the palette gives. */
export function swatchColor(id: AccentThemeId): string {
  return id === 'mono' ? 'var(--color-mono)' : rankFill(OWN_COLOR_RANKS[id]);
}

export interface PaletteState {
  /**
   * The palette on screen: the default while the player has not chosen one, and `moni` while
   * choosing is locked. The stored choice stays, so unlocking brings it back.
   */
  themeId: ThemeId;
  /** Whether only supporters can choose a color, and this player is not one. */
  locked: boolean;
  setLocked: (locked: boolean) => void;
  /**
   * Set without pushing to the server — used when applying a server value.
   * An id this version does not know (saved by a newer one) changes nothing.
   */
  setLocal: (id: ThemeId, chosen?: boolean, chosenAt?: string) => void;
  /** Set as the player's choice: persist to localStorage + DOM attribute and sync. Not when locked. */
  setThemeId: (id: ThemeId) => void;
  /** Re-read from localStorage and sync DOM attribute. */
  hydrate: () => void;
}

function isValidThemeId(val: unknown): val is ThemeId {
  return typeof val === 'string' && (THEME_IDS as readonly string[]).includes(val);
}

/** The palette and mark as stored. Reading never rewrites them, even when another one is shown. */
export function readStoredPalette(): PalettePreference {
  const candidates = [
    loadFromStorage<string>(THEME_ID_STORAGE_KEY),
    loadFromStorage<string>(PALETTE_STORAGE_KEY),
    getRawStorage(THEME_ID_STORAGE_KEY),
    getRawStorage(PALETTE_STORAGE_KEY),
  ];
  for (const candidate of candidates) {
    if (isValidThemeId(candidate)) {
      const chosen = loadFromStorage<boolean>(THEME_CHOSEN_STORAGE_KEY) === true;
      const chosenAt = loadFromStorage<string>(THEME_CHOSEN_AT_STORAGE_KEY);
      return {
        themeId: candidate,
        ...(chosen ? { themeChosen: true as const } : {}),
        ...(chosenAt ? { themeChosenAt: chosenAt } : {}),
      };
    }
  }
  return {};
}

/** Palettes available to everyone even when other colors are reserved for supporters. */
export const FREE_THEME_IDS = [RANK_THEME_ID, 'mono'] as const satisfies readonly ThemeId[];

export function isFreeTheme(id: ThemeId): boolean {
  return (FREE_THEME_IDS as readonly string[]).includes(id);
}

function resolveStoredThemeId(locked: boolean): ThemeId {
  const { themeId, themeChosen } = readStoredPalette();
  const resolved = resolveThemeId(themeId, themeChosen);
  if (locked && !isFreeTheme(resolved)) return RANK_THEME_ID;
  return resolved;
}

function persistPalette(id: ThemeId, chosen: boolean, chosenAt?: string): void {
  saveToStorage(THEME_ID_STORAGE_KEY, id);
  if (chosen) {
    saveToStorage(THEME_CHOSEN_STORAGE_KEY, true);
  } else {
    removeFromStorage(THEME_CHOSEN_STORAGE_KEY);
  }
  if (chosenAt) {
    saveToStorage(THEME_CHOSEN_AT_STORAGE_KEY, chosenAt);
  } else {
    removeFromStorage(THEME_CHOSEN_AT_STORAGE_KEY);
  }
}

function applyPaletteToRoot(id: ThemeId): void {
  document.documentElement.setAttribute('data-palette', id);
}

const readLocked = () => loadFromStorage<boolean>(THEMES_LOCKED_STORAGE_KEY) === true;

const initiallyLocked = readLocked();
const initialId = resolveStoredThemeId(initiallyLocked);
applyPaletteToRoot(initialId);

export const usePaletteStore = create<PaletteState>()((set, get) => ({
  themeId: initialId,
  locked: initiallyLocked,

  setLocked: (locked: boolean) => {
    saveToStorage(THEMES_LOCKED_STORAGE_KEY, locked);
    if (locked === get().locked) return;
    const themeId = resolveStoredThemeId(locked);
    applyPaletteToRoot(themeId);
    set({ locked, themeId });
  },

  setLocal: (id: ThemeId, chosen = false, chosenAt?: string) => {
    if (!isValidThemeId(id)) return;
    persistPalette(id, chosen, chosenAt);
    const resolved = resolveThemeId(id, chosen);
    const displayed = get().locked && !isFreeTheme(resolved) ? RANK_THEME_ID : resolved;
    applyPaletteToRoot(displayed);
    set({ themeId: displayed });
  },

  setThemeId: (id: ThemeId) => {
    if (!isValidThemeId(id)) return;
    if (get().locked && !isFreeTheme(id)) return;
    const now = new Date().toISOString();
    persistPalette(id, true, now);
    stampPreferencesChanged(now);
    applyPaletteToRoot(id);
    set({ themeId: id });
    notifyPreferenceChanged();
  },

  hydrate: () => {
    const locked = readLocked();
    const resolved = resolveStoredThemeId(locked);
    applyPaletteToRoot(resolved);
    set({ themeId: resolved, locked });
  },
}));

/** Whether the color follows the rank or the time, for components that look different in that palette. */
export function useMultiColor(): boolean {
  return usePaletteStore((s) => s.themeId === RANK_THEME_ID);
}
