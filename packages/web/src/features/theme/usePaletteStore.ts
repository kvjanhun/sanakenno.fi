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

export const PALETTE_STORAGE_KEY = 'sanakenno_palette';
export const THEME_ID_STORAGE_KEY = 'sanakenno_theme_id';
/** Marks the stored palette as the player's own choice. */
export const THEME_CHOSEN_STORAGE_KEY = 'sanakenno_theme_chosen';

export const PALETTE_LABELS: Record<ThemeId, string> = {
  hehku: 'Hehku',
  meri: 'Meri',
  metsa: 'Metsä',
  yo: 'Yö',
  aamu: 'Aamu',
  mono: 'Hiili',
  moni: 'Monivärinen',
};

/** The palette with several colors. All others have one accent. */
export const MULTI_COLOR_THEME_ID = 'moni' satisfies ThemeId;
export type AccentThemeId = Exclude<ThemeId, typeof MULTI_COLOR_THEME_ID>;

export const ACCENT_THEME_IDS = THEME_IDS.filter(
  (id): id is AccentThemeId => id !== MULTI_COLOR_THEME_ID,
);

/** Dots that stand for the multi-color palette in the palette choices. */
export const MULTI_COLOR_DOTS = ['#e8650c', '#2b69ea', '#4caf50', '#f44336'] as const;

/** Accent swatch colour for a palette in the resolved scheme. */
export function paletteAccent(id: AccentThemeId, scheme: 'light' | 'dark'): string {
  const map: Record<AccentThemeId, { light: string; dark: string }> = {
    hehku: { light: '#ff643e', dark: '#e05030' },
    meri: { light: '#0d9488', dark: '#2dd4bf' },
    metsa: { light: '#15803d', dark: '#22c55e' },
    yo: { light: '#6366f1', dark: '#818cf8' },
    aamu: { light: '#d97706', dark: '#f59e0b' },
    mono: { light: '#111827', dark: '#f3f4f6' },
  };
  return map[id][scheme];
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

/** Whether the palette is the multi-color one, for components that look different in it. */
export function useMultiColor(): boolean {
  return usePaletteStore((s) => s.themeId === MULTI_COLOR_THEME_ID);
}
