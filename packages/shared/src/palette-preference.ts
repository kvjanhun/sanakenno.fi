import { DEFAULT_THEME_ID, type PlayerPreferences, type ThemeId } from './auth-types.js';

/** A stored or synced palette with its mark and the time it was picked. */
export type PalettePreference = Pick<
  PlayerPreferences,
  'themeId' | 'themeChosen' | 'themeChosenAt'
>;

type SavedPalette = PalettePreference & Pick<PlayerPreferences, 'updated_at'>;

/** The palette to show: the default for a missing palette and for a `hehku` nobody chose. */
export function resolveThemeId(themeId?: ThemeId | null, themeChosen?: boolean): ThemeId {
  if (!themeId || (themeId === 'hehku' && !themeChosen)) return DEFAULT_THEME_ID;
  return themeId;
}

/** App versions without `themeChosenAt` leave it out, so the time of their save stands in for it. */
function pickedAt(palette: SavedPalette): string {
  return palette.themeChosenAt ?? palette.updated_at;
}

/**
 * Merge two saved palettes. The one picked last wins, and `incoming` wins a tie, except that
 * - a missing palette replaces nothing,
 * - an unmarked `hehku`, which app versions without the mark send for every player on their
 *   default, replaces neither `moni` nor a chosen `hehku`,
 * - the same palette sent again without a time is not a new pick.
 */
export function mergePalette(
  stored: SavedPalette | null | undefined,
  incoming: SavedPalette,
): PalettePreference {
  let source = incoming;
  if (stored?.themeId) {
    const storedIsNewer = Date.parse(pickedAt(stored)) > Date.parse(pickedAt(incoming));
    const [older, newer] = storedIsNewer ? [incoming, stored] : [stored, incoming];
    const isUnmarkedHehku = newer.themeId === 'hehku' && !newer.themeChosen;
    const olderResists =
      older.themeId === 'moni' || (older.themeId === 'hehku' && older.themeChosen === true);
    const isRepeat =
      newer.themeId === older.themeId &&
      !newer.themeChosenAt &&
      !(newer.themeChosen && !older.themeChosen);
    source = !newer.themeId || (isUnmarkedHehku && olderResists) || isRepeat ? older : newer;
  }
  if (!source.themeId) return {};
  return {
    themeId: source.themeId,
    ...(source.themeChosen ? { themeChosen: true as const } : {}),
    themeChosenAt: pickedAt(source),
  };
}

/** Whether two palettes and their marks are the same, whenever they were picked. */
export function isSamePalette(a: PalettePreference, b: PalettePreference): boolean {
  return a.themeId === b.themeId && Boolean(a.themeChosen) === Boolean(b.themeChosen);
}
