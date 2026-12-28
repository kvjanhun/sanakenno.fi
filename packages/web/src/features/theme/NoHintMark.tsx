import type { NoHintMilestone } from '@sanakenno/shared';
import { CircleIcon, CircleOffIcon, CircleStarIcon } from '../gameplay/icons.js';
import { FluentIcon, type FluentIconName } from './ColorIcon.js';
import { useMultiColor } from './usePaletteStore.js';

/** Medal for each limit of points without hints, in the multi-color palette. */
export const NO_HINT_MEDALS: Record<NoHintMilestone['pct'], FluentIconName> = {
  25: 'medal-bronze',
  50: 'medal-silver',
  70: 'medal-gold',
};

/** The box and the line icons in the one-accent palettes, by the size of the medal. */
const LINE_SIZES = {
  22: { box: 21, reached: 21, open: 18, lost: 20, strokeWidth: 2.2 },
  28: { box: 28, reached: 26, open: 24, lost: 26, strokeWidth: 2.3 },
} as const;

/** The medal fills this share of its box, and so does the disc that waits for it. */
const DISC_SHARE = 28 / 32;
const LOST_DOT_PX = 6;

export interface NoHintMarkProps {
  pct: NoHintMilestone['pct'];
  /** Points reached without hints, still possible, or no longer possible. */
  state: 'reached' | 'open' | 'lost';
  /** Medal size in px: 22 beside the rank bar, 28 in the open rank list. */
  size: keyof typeof LINE_SIZES;
}

/** Decorative mark for one limit of points without hints. Every state takes up the same space. */
export function NoHintMark({ pct, state, size }: NoHintMarkProps): React.JSX.Element {
  const inColor = useMultiColor();
  const line = LINE_SIZES[size];
  const box = inColor ? size : line.box;

  let mark: React.JSX.Element;
  if (inColor) {
    const diameter = state === 'lost' ? LOST_DOT_PX : size * DISC_SHARE;
    mark =
      state === 'reached' ? (
        <FluentIcon name={NO_HINT_MEDALS[pct]} size={size} />
      ) : (
        <span
          className="rounded-full"
          style={{ width: diameter, height: diameter, background: 'var(--color-mark-open)' }}
        />
      );
  } else if (state === 'reached') {
    mark = <CircleStarIcon size={line.reached} strokeWidth={2.3} />;
  } else if (state === 'open') {
    mark = <CircleIcon size={line.open} strokeWidth={line.strokeWidth} />;
  } else {
    mark = <CircleOffIcon size={line.lost} strokeWidth={line.strokeWidth} />;
  }

  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center"
      style={{ width: box, height: box }}
    >
      {mark}
    </span>
  );
}
