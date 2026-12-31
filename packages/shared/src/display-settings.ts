import type { DisplayChoice, DisplaySettings } from './auth-types.js';

/** The choice made last. `incoming` wins a tie, and a missing choice replaces nothing. */
function latest<T>(
  stored: DisplayChoice<T> | undefined,
  incoming: DisplayChoice<T> | undefined,
): DisplayChoice<T> | undefined {
  if (!stored || !incoming) return incoming ?? stored;
  return Date.parse(stored.chosenAt) > Date.parse(incoming.chosenAt) ? stored : incoming;
}

/** Merge the display settings of a player, each on its own by the time it was chosen. */
export function mergeDisplaySettings(
  stored: DisplaySettings | null | undefined,
  incoming: DisplaySettings | null | undefined,
): DisplaySettings {
  const controlLayout = latest(stored?.controlLayout, incoming?.controlLayout);
  const colorIcons = latest(stored?.colorIcons, incoming?.colorIcons);
  const rankBar = latest(stored?.rankBar, incoming?.rankBar);
  const leftHanded = latest(stored?.leftHanded, incoming?.leftHanded);
  const lastSecondsGlow = latest(stored?.lastSecondsGlow, incoming?.lastSecondsGlow);
  const acceptBorder = latest(stored?.acceptBorder, incoming?.acceptBorder);
  const deleteBorder = latest(stored?.deleteBorder, incoming?.deleteBorder);
  return {
    ...(controlLayout ? { controlLayout } : {}),
    ...(colorIcons ? { colorIcons } : {}),
    ...(rankBar ? { rankBar } : {}),
    ...(leftHanded ? { leftHanded } : {}),
    ...(lastSecondsGlow ? { lastSecondsGlow } : {}),
    ...(acceptBorder ? { acceptBorder } : {}),
    ...(deleteBorder ? { deleteBorder } : {}),
  };
}

/** Whether two sets hold the same choices, made at the same times. */
export function isSameDisplaySettings(
  a: DisplaySettings | null | undefined,
  b: DisplaySettings | null | undefined,
): boolean {
  return (
    [
      'controlLayout',
      'colorIcons',
      'rankBar',
      'leftHanded',
      'lastSecondsGlow',
      'acceptBorder',
      'deleteBorder',
    ] as const
  ).every(
    (key) => a?.[key]?.value === b?.[key]?.value && a?.[key]?.chosenAt === b?.[key]?.chosenAt,
  );
}
