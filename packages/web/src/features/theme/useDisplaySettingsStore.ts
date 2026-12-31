import { create } from 'zustand';
import {
  CONTROL_LAYOUTS,
  type ControlLayout,
  type DisplaySettings,
  type ThemeId,
} from '@sanakenno/shared';
import { loadFromStorage, saveToStorage } from '../gameplay/storage.js';
import { notifyPreferenceChanged } from './preference-sync.js';
import {
  isAccentTheme,
  RANK_THEME_ID,
  usePaletteStore,
  type AccentThemeId,
} from './usePaletteStore.js';

/** Settings the player has touched. They are synced, each with the time it was chosen. */
export const RANK_BAR_STORAGE_KEY = 'sanakenno_rank_bar';
export const CONTROL_LAYOUT_STORAGE_KEY = 'sanakenno_control_layout';
export const COLOR_ICONS_STORAGE_KEY = 'sanakenno_color_icons';
export const LEFT_HANDED_STORAGE_KEY = 'sanakenno_left_handed';
export const LAST_SECONDS_GLOW_STORAGE_KEY = 'sanakenno_last_seconds_glow';
export const ACCEPT_BORDER_STORAGE_KEY = 'sanakenno_accept_border';
export const DELETE_BORDER_STORAGE_KEY = 'sanakenno_delete_border';
export const DISPLAY_CHOSEN_AT_STORAGE_KEY = 'sanakenno_display_chosen_at';
/** The last own color stays on the device. */
export const OWN_COLOR_STORAGE_KEY = 'sanakenno_own_color';

const DEFAULT_OWN_COLOR: AccentThemeId = 'yo';

export interface DisplaySettingsState {
  /** Rank colors in the bar and the dots while the player uses a color of their own. */
  rankBar: boolean;
  colorIcons: boolean;
  controlLayout: ControlLayout;
  /** Every layout of the game keys is mirrored. */
  leftHanded: boolean;
  /** The letters of Pikakenno glow red when the time is about to end. */
  lastSecondsGlow: boolean;
  /** The green color of accept and the red one of delete in Pikakenno, borders at first. */
  acceptBorder: boolean;
  deleteBorder: boolean;
  /** The color that "Oma väri" brings back. */
  ownColor: AccentThemeId;
  setRankBar: (on: boolean) => void;
  setColorIcons: (on: boolean) => void;
  setControlLayout: (layout: ControlLayout) => void;
  setLeftHanded: (on: boolean) => void;
  setLastSecondsGlow: (on: boolean) => void;
  setAcceptBorder: (on: boolean) => void;
  setDeleteBorder: (on: boolean) => void;
  /**
   * Set without pushing to the server, for choices that came from it.
   * A layout this version does not know (saved by a newer one) changes nothing.
   */
  setLocal: (choices: DisplaySettings) => void;
  /** Re-read from localStorage. */
  hydrate: () => void;
}

type ChosenTimes = Partial<Record<keyof DisplaySettings, string>>;

function isKnownLayout(layout: unknown): layout is ControlLayout {
  return (CONTROL_LAYOUTS as readonly unknown[]).includes(layout);
}

/**
 * The settings touched on this device or on a linked one, or undefined while all are on their
 * defaults. One stored without a time counts as older than any with a time.
 */
export function readDisplayChoices(): DisplaySettings | undefined {
  const times = loadFromStorage<ChosenTimes>(DISPLAY_CHOSEN_AT_STORAGE_KEY) ?? {};
  const chosenAt = (key: keyof DisplaySettings) => times[key] ?? new Date(0).toISOString();
  const choices: DisplaySettings = {};

  const controlLayout = loadFromStorage<string>(CONTROL_LAYOUT_STORAGE_KEY);
  if (isKnownLayout(controlLayout)) {
    choices.controlLayout = { value: controlLayout, chosenAt: chosenAt('controlLayout') };
  }
  const colorIcons = loadFromStorage<boolean>(COLOR_ICONS_STORAGE_KEY);
  if (typeof colorIcons === 'boolean') {
    choices.colorIcons = { value: colorIcons, chosenAt: chosenAt('colorIcons') };
  }
  const rankBar = loadFromStorage<boolean>(RANK_BAR_STORAGE_KEY);
  if (typeof rankBar === 'boolean') {
    choices.rankBar = { value: rankBar, chosenAt: chosenAt('rankBar') };
  }
  const leftHanded = loadFromStorage<boolean>(LEFT_HANDED_STORAGE_KEY);
  if (typeof leftHanded === 'boolean') {
    choices.leftHanded = { value: leftHanded, chosenAt: chosenAt('leftHanded') };
  }
  const lastSecondsGlow = loadFromStorage<boolean>(LAST_SECONDS_GLOW_STORAGE_KEY);
  if (typeof lastSecondsGlow === 'boolean') {
    choices.lastSecondsGlow = { value: lastSecondsGlow, chosenAt: chosenAt('lastSecondsGlow') };
  }
  const acceptBorder = loadFromStorage<boolean>(ACCEPT_BORDER_STORAGE_KEY);
  if (typeof acceptBorder === 'boolean') {
    choices.acceptBorder = { value: acceptBorder, chosenAt: chosenAt('acceptBorder') };
  }
  const deleteBorder = loadFromStorage<boolean>(DELETE_BORDER_STORAGE_KEY);
  if (typeof deleteBorder === 'boolean') {
    choices.deleteBorder = { value: deleteBorder, chosenAt: chosenAt('deleteBorder') };
  }
  return Object.keys(choices).length > 0 ? choices : undefined;
}

function storeChoices({
  controlLayout,
  colorIcons,
  rankBar,
  leftHanded,
  lastSecondsGlow,
  acceptBorder,
  deleteBorder,
}: DisplaySettings): void {
  const times = loadFromStorage<ChosenTimes>(DISPLAY_CHOSEN_AT_STORAGE_KEY) ?? {};
  if (controlLayout) {
    saveToStorage(CONTROL_LAYOUT_STORAGE_KEY, controlLayout.value);
    times.controlLayout = controlLayout.chosenAt;
  }
  if (colorIcons) {
    saveToStorage(COLOR_ICONS_STORAGE_KEY, colorIcons.value);
    times.colorIcons = colorIcons.chosenAt;
  }
  if (rankBar) {
    saveToStorage(RANK_BAR_STORAGE_KEY, rankBar.value);
    times.rankBar = rankBar.chosenAt;
  }
  if (leftHanded) {
    saveToStorage(LEFT_HANDED_STORAGE_KEY, leftHanded.value);
    times.leftHanded = leftHanded.chosenAt;
  }
  if (lastSecondsGlow) {
    saveToStorage(LAST_SECONDS_GLOW_STORAGE_KEY, lastSecondsGlow.value);
    times.lastSecondsGlow = lastSecondsGlow.chosenAt;
  }
  if (acceptBorder) {
    saveToStorage(ACCEPT_BORDER_STORAGE_KEY, acceptBorder.value);
    times.acceptBorder = acceptBorder.chosenAt;
  }
  if (deleteBorder) {
    saveToStorage(DELETE_BORDER_STORAGE_KEY, deleteBorder.value);
    times.deleteBorder = deleteBorder.chosenAt;
  }
  saveToStorage(DISPLAY_CHOSEN_AT_STORAGE_KEY, times);
}

function shownSettings(): Pick<
  DisplaySettingsState,
  | 'rankBar'
  | 'colorIcons'
  | 'controlLayout'
  | 'leftHanded'
  | 'lastSecondsGlow'
  | 'acceptBorder'
  | 'deleteBorder'
> {
  const choices = readDisplayChoices();
  return {
    rankBar: choices?.rankBar?.value ?? false,
    colorIcons: choices?.colorIcons?.value ?? true,
    controlLayout: choices?.controlLayout?.value ?? 'below',
    leftHanded: choices?.leftHanded?.value ?? false,
    lastSecondsGlow: choices?.lastSecondsGlow?.value ?? true,
    acceptBorder: choices?.acceptBorder?.value ?? true,
    deleteBorder: choices?.deleteBorder?.value ?? true,
  };
}

function readOwnColor(): AccentThemeId {
  const current = usePaletteStore.getState().themeId;
  const stored = loadFromStorage<ThemeId>(OWN_COLOR_STORAGE_KEY);
  return isAccentTheme(current) ? current : isAccentTheme(stored) ? stored : DEFAULT_OWN_COLOR;
}

export const useDisplaySettingsStore = create<DisplaySettingsState>()((set, get) => {
  /** The time goes with the choice and not into the time of all preferences. */
  const choose = (choices: DisplaySettings) => {
    get().setLocal(choices);
    notifyPreferenceChanged();
  };
  const now = () => new Date().toISOString();
  return {
    ...shownSettings(),
    ownColor: readOwnColor(),
    setRankBar: (value) => choose({ rankBar: { value, chosenAt: now() } }),
    setColorIcons: (value) => choose({ colorIcons: { value, chosenAt: now() } }),
    setControlLayout: (value) => choose({ controlLayout: { value, chosenAt: now() } }),
    setLeftHanded: (value) => choose({ leftHanded: { value, chosenAt: now() } }),
    setLastSecondsGlow: (value) => choose({ lastSecondsGlow: { value, chosenAt: now() } }),
    setAcceptBorder: (value) => choose({ acceptBorder: { value, chosenAt: now() } }),
    setDeleteBorder: (value) => choose({ deleteBorder: { value, chosenAt: now() } }),
    setLocal: ({ controlLayout, ...others }) => {
      const choices = isKnownLayout(controlLayout?.value) ? { controlLayout, ...others } : others;
      storeChoices(choices);
      // Shown also when the browser refuses to store them
      set((shown) => ({
        controlLayout: isKnownLayout(controlLayout?.value)
          ? controlLayout.value
          : shown.controlLayout,
        colorIcons: choices.colorIcons?.value ?? shown.colorIcons,
        rankBar: choices.rankBar?.value ?? shown.rankBar,
        leftHanded: choices.leftHanded?.value ?? shown.leftHanded,
        lastSecondsGlow: choices.lastSecondsGlow?.value ?? shown.lastSecondsGlow,
        acceptBorder: choices.acceptBorder?.value ?? shown.acceptBorder,
        deleteBorder: choices.deleteBorder?.value ?? shown.deleteBorder,
      }));
    },
    hydrate: () => set({ ...shownSettings(), ownColor: readOwnColor() }),
  };
});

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
  const ownColor = [themeId, previous.themeId].find(isAccentTheme);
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

/** Whether icons are in color. */
export function useColorIcons(): boolean {
  return useDisplaySettingsStore((s) => s.colorIcons);
}
