import { create } from 'zustand';
import { DEFAULT_THEME_ID, THEME_IDS, type ThemeId } from '@sanakenno/shared';
import { getRawStorage, loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { notifyPreferenceChanged, PREFERENCES_UPDATED_AT_KEY } from './preference-sync.js';

export const PALETTE_STORAGE_KEY = 'sanakenno_palette';
export const THEME_ID_STORAGE_KEY = 'sanakenno_theme_id';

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
  themeId: ThemeId;
  /**
   * Set without pushing to the server — used when applying a server value.
   * An id this version does not know (saved by a newer one) changes nothing.
   */
  setLocal: (id: ThemeId) => void;
  /** Set locally and persist to localStorage + DOM attribute. */
  setThemeId: (id: ThemeId) => void;
  /** Re-read from localStorage and sync DOM attribute. */
  hydrate: () => void;
}

function isValidThemeId(val: unknown): val is ThemeId {
  return typeof val === 'string' && (THEME_IDS as readonly string[]).includes(val);
}

function readStoredPalette(): ThemeId {
  const candidates = [
    loadFromStorage<string>(THEME_ID_STORAGE_KEY),
    loadFromStorage<string>(PALETTE_STORAGE_KEY),
    getRawStorage(THEME_ID_STORAGE_KEY),
    getRawStorage(PALETTE_STORAGE_KEY),
  ];
  for (const candidate of candidates) {
    if (isValidThemeId(candidate)) {
      return candidate;
    }
  }
  return DEFAULT_THEME_ID;
}

function persistPalette(id: ThemeId): void {
  saveToStorage(THEME_ID_STORAGE_KEY, id);
}

function applyPaletteToRoot(id: ThemeId): void {
  document.documentElement.setAttribute('data-palette', id);
}

const initialId = readStoredPalette();
applyPaletteToRoot(initialId);

export const usePaletteStore = create<PaletteState>()((set) => ({
  themeId: initialId,

  setLocal: (id: ThemeId) => {
    if (!isValidThemeId(id)) return;
    persistPalette(id);
    applyPaletteToRoot(id);
    set({ themeId: id });
  },

  setThemeId: (id: ThemeId) => {
    if (!isValidThemeId(id)) return;
    persistPalette(id);
    saveToStorage(PREFERENCES_UPDATED_AT_KEY, new Date().toISOString());
    applyPaletteToRoot(id);
    set({ themeId: id });
    notifyPreferenceChanged();
  },

  hydrate: () => {
    const resolved = readStoredPalette();
    applyPaletteToRoot(resolved);
    set({ themeId: resolved });
  },
}));
