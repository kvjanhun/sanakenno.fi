import type { NoHintMilestone } from '@sanakenno/shared';
import { CircleIcon, CircleOffIcon, CircleStarIcon } from '../gameplay/icons.js';
import { FlatIcon, type FlatIconName } from './ColorIcon.js';
import { useMultiColor } from './usePaletteStore.js';

/** Medal for each limit of points without hints, in the multi-color palette. */
export const NO_HINT_MEDALS: Record<NoHintMilestone['pct'], FlatIconName> = {
  25: 'medal-bronze',
  50: 'medal-silver',
  70: 'medal-gold',
};

/** The box and the line icons in the one-accent palettes, by the size of the medal. */
const LINE_SIZES = {
  22: { box: 21, reached: 21, open: 18, lost: 20, strokeWidth: 2.2 },
  28: { box: 28, reached: 26, open: 24, lost: 26, strokeWidth: 2.3 },
} as const;

/** The disc of the medal files with their star cut out of it, for a medal that waits. */
const OPEN_MEDAL =
  'M24 3a21 21 0 1 0 0 42a21 21 0 1 0 0-42z' +
  'm0 8l3.9 7.9l8.7 1.3l-6.3 6.1l1.5 8.7l-7.8-4.1l-7.8 4.1l1.5-8.7l-6.3-6.1l8.7-1.3z';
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
    mark =
      state === 'reached' ? (
        <FlatIcon name={NO_HINT_MEDALS[pct]} size={size} />
      ) : state === 'open' ? (
        <svg viewBox="0 0 48 48" width={size} height={size} fill="var(--color-mark-open)">
          <path fillRule="evenodd" d={OPEN_MEDAL} />
        </svg>
      ) : (
        <span
          className="rounded-full"
          style={{ width: LOST_DOT_PX, height: LOST_DOT_PX, background: 'var(--color-mark-open)' }}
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
