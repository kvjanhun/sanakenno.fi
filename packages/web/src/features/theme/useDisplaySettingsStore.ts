import { create } from 'zustand';
import type { ThemeId } from '@sanakenno/shared';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import {
  ACCENT_THEME_IDS,
  RANK_THEME_ID,
  usePaletteStore,
  type AccentThemeId,
} from './usePaletteStore.js';

/** Display settings of this device. They are never sent to the server. */
export const RANK_BAR_STORAGE_KEY = 'sanakenno_rank_bar';
export const CONTROL_LAYOUT_STORAGE_KEY = 'sanakenno_control_layout';
export const COLOR_ICONS_STORAGE_KEY = 'sanakenno_color_icons';
export const OWN_COLOR_STORAGE_KEY = 'sanakenno_own_color';

/** Where the keys of the game are: below the honeycomb, beside it, or beside the typed word. */
export const CONTROL_LAYOUTS = ['below', 'side', 'word'] as const;
export type ControlLayout = (typeof CONTROL_LAYOUTS)[number];

const DEFAULT_OWN_COLOR: AccentThemeId = 'yo';

export interface DisplaySettingsState {
  /** Rank colors in the bar and the dots while the player uses a color of their own. */
  rankBar: boolean;
  /** Color icons on or off, or null until the player has chosen. */
  colorIcons: boolean | null;
  controlLayout: ControlLayout;
  /** The color that "Oma väri" brings back. */
  ownColor: AccentThemeId;
  setRankBar: (on: boolean) => void;
  setColorIcons: (on: boolean) => void;
  setControlLayout: (layout: ControlLayout) => void;
  /** Re-read from localStorage. */
  hydrate: () => void;
}

function isAccent(id: ThemeId | null): id is AccentThemeId {
  return (ACCENT_THEME_IDS as readonly (ThemeId | null)[]).includes(id);
}

function readStored(): Pick<
  DisplaySettingsState,
  'rankBar' | 'colorIcons' | 'controlLayout' | 'ownColor'
> {
  const current = usePaletteStore.getState().themeId;
  const stored = loadFromStorage<ThemeId>(OWN_COLOR_STORAGE_KEY);
  const layout = loadFromStorage<ControlLayout>(CONTROL_LAYOUT_STORAGE_KEY);
  return {
    rankBar: loadFromStorage<boolean>(RANK_BAR_STORAGE_KEY) === true,
    colorIcons: loadFromStorage<boolean>(COLOR_ICONS_STORAGE_KEY),
    controlLayout: CONTROL_LAYOUTS.find((known) => known === layout) ?? 'below',
    ownColor: isAccent(current) ? current : isAccent(stored) ? stored : DEFAULT_OWN_COLOR,
  };
}

export const useDisplaySettingsStore = create<DisplaySettingsState>()((set) => ({
  ...readStored(),
  setRankBar: (on) => {
    saveToStorage(RANK_BAR_STORAGE_KEY, on);
    set({ rankBar: on });
  },
  setColorIcons: (on) => {
    saveToStorage(COLOR_ICONS_STORAGE_KEY, on);
    set({ colorIcons: on });
  },
  setControlLayout: (layout) => {
    saveToStorage(CONTROL_LAYOUT_STORAGE_KEY, layout);
    set({ controlLayout: layout });
  },
  hydrate: () => set(readStored()),
}));

const hasRankColors = (themeId: ThemeId, rankBar: boolean) => themeId === RANK_THEME_ID || rankBar;

function applyRankColorsToRoot(): void {
  document.documentElement.toggleAttribute(
    'data-rank-colors',
    hasRankColors(usePaletteStore.getState().themeId, useDisplaySettingsStore.getState().rankBar),
  );
}

applyRankColorsToRoot();
useDisplaySettingsStore.subscribe(applyRankColorsToRoot);
usePaletteStore.subscribe(({ themeId }, previous) => {
  // The palette can also come from another device, so remember it here and not in the picker.
  // A color picked before this setting existed is saved when the player leaves it.
  const ownColor = [themeId, previous.themeId].find(isAccent);
  if (ownColor && themeId !== previous.themeId) {
    saveToStorage(OWN_COLOR_STORAGE_KEY, ownColor);
    useDisplaySettingsStore.setState({ ownColor });
  }
  applyRankColorsToRoot();
});

/** Whether the bar and the dots have rank colors. */
export function useRankColors(): boolean {
  const rankBar = useDisplaySettingsStore((s) => s.rankBar);
  return usePaletteStore((s) => hasRankColors(s.themeId, rankBar));
}

/** Whether icons are in color. Until the player chooses, they are in "Tason mukaan" only. */
export function useColorIcons(): boolean {
  const colorIcons = useDisplaySettingsStore((s) => s.colorIcons);
  return usePaletteStore((s) => colorIcons ?? s.themeId === RANK_THEME_ID);
}
