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
  moni: 'Tason mukaan',
};

/** The palette whose color follows the rank on screen. All others have one accent. */
export const RANK_THEME_ID = 'moni' satisfies ThemeId;
export type AccentThemeId = Exclude<ThemeId, typeof RANK_THEME_ID>;

/** The colors to pick from, each the color of one rank, from the lowest rank to the highest. */
const OWN_COLORS = {
  aamu: 'Etsi sanoja!',
  yo: 'Hyvä alku',
  meri: 'Nyt mennään!',
  metsa: 'Onnistuja',
  ruusu: 'Sanavalmis',
  puolukka: 'Sanataituri',
  hehku: 'Ällistyttävä',
  kanerva: 'Täysi kenno',
} as const satisfies Record<Exclude<AccentThemeId, 'mono'>, string>;

export function isAccentTheme(id: ThemeId | null): id is AccentThemeId {
  return id === 'mono' || (id !== null && Object.hasOwn(OWN_COLORS, id));
}

/** The swatches to show. `mono` is no rank's color, so only a player who already has it sees it. */
export function ownColorChoices(current: ThemeId): AccentThemeId[] {
  const colors = Object.keys(OWN_COLORS) as AccentThemeId[];
  return current === 'mono' ? [...colors, 'mono'] : colors;
}

/** The color of a swatch: the center cell that the palette gives. */
export function swatchColor(id: AccentThemeId): string {
  return id === 'mono' ? 'var(--color-mono)' : rankFill(OWN_COLORS[id]);
}

export interface PaletteState {
  /** The palette on screen, which is the default while the player has not chosen one. */
  themeId: ThemeId;
  /**
   * Set without pushing to the server — used when applying a server value.
   * An id this version does not know (saved by a newer one) changes nothing.
   */
  setLocal: (id: ThemeId, chosen?: boolean, chosenAt?: string) => void;
  /** Set as the player's choice: persist to localStorage + DOM attribute and sync. */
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

function resolveStoredThemeId(): ThemeId {
  const { themeId, themeChosen } = readStoredPalette();
  return resolveThemeId(themeId, themeChosen);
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

const initialId = resolveStoredThemeId();
applyPaletteToRoot(initialId);

export const usePaletteStore = create<PaletteState>()((set) => ({
  themeId: initialId,

  setLocal: (id: ThemeId, chosen = false, chosenAt?: string) => {
    if (!isValidThemeId(id)) return;
    persistPalette(id, chosen, chosenAt);
    const resolved = resolveThemeId(id, chosen);
    applyPaletteToRoot(resolved);
    set({ themeId: resolved });
  },

  setThemeId: (id: ThemeId) => {
    if (!isValidThemeId(id)) return;
    const now = new Date().toISOString();
    persistPalette(id, true, now);
    stampPreferencesChanged(now);
    applyPaletteToRoot(id);
    set({ themeId: id });
    notifyPreferenceChanged();
  },

  hydrate: () => {
    const resolved = resolveStoredThemeId();
    applyPaletteToRoot(resolved);
    set({ themeId: resolved });
  },
}));

/** Whether the color follows the rank, for components that look different in that palette. */
export function useMultiColor(): boolean {
  return usePaletteStore((s) => s.themeId === RANK_THEME_ID);
}
