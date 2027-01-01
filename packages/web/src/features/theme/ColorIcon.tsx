import type { ComponentType, CSSProperties } from 'react';
import alphabeticalSortingAz from '../../assets/flat-color/alphabetical-sorting-az.svg';
import approval from '../../assets/flat-color/approval.svg';
import barChart from '../../assets/flat-color/bar-chart.svg';
import brokenLink from '../../assets/flat-color/broken-link.svg';
import calendar from '../../assets/flat-color/calendar.svg';
import clock from '../../assets/flat-color/clock.svg';
import dataProtection from '../../assets/flat-color/data-protection.svg';
import diploma2 from '../../assets/flat-color/diploma-2.svg';
import flashOn from '../../assets/flat-color/flash-on.svg';
import fullComb from '../../assets/flat-color/full-comb.svg';
import heart from '../../assets/flat-color/heart.svg';
import idea from '../../assets/flat-color/idea.svg';
import keyboard from '../../assets/flat-color/keyboard.svg';
import license from '../../assets/flat-color/license.svg';
import medalBronze from '../../assets/flat-color/medal-bronze.svg';
import medalGold from '../../assets/flat-color/medal-gold.svg';
import medalSilver from '../../assets/flat-color/medal-silver.svg';
import multipleDevices from '../../assets/flat-color/multiple-devices.svg';
import openBook from '../../assets/flat-color/open-book.svg';
import palette from '../../assets/flat-color/palette.svg';
import phoneAndroid from '../../assets/flat-color/phone-android.svg';
import planner from '../../assets/flat-color/planner.svg';
import positiveDynamic from '../../assets/flat-color/positive-dynamic.svg';
import puzzle from '../../assets/flat-color/puzzle.svg';
import rating from '../../assets/flat-color/rating.svg';
import ruler from '../../assets/flat-color/ruler.svg';
import rules from '../../assets/flat-color/rules.svg';
import settings from '../../assets/flat-color/settings.svg';
import smartphoneTablet from '../../assets/flat-color/smartphone-tablet.svg';
import sparkles from '../../assets/flat-color/sparkles.svg';
import support from '../../assets/flat-color/support.svg';
import webPage from '../../assets/flat-color/web-page.svg';
import type { IconProps } from '../gameplay/icons.js';
import { useColorIcons } from './useDisplaySettingsStore.js';

/**
 * Flat Color Icons by Icons8, MIT. Several are recolored to blue, teal, slate and amber, and some
 * are drawn for this app. OPEN_SOURCE_LICENSES.md lists both.
 */
const FLAT = {
  'alphabetical-sorting-az': alphabeticalSortingAz,
  approval,
  'bar-chart': barChart,
  'broken-link': brokenLink,
  calendar,
  clock,
  'data-protection': dataProtection,
  'diploma-2': diploma2,
  'flash-on': flashOn,
  'full-comb': fullComb,
  heart,
  idea,
  keyboard,
  license,
  'medal-bronze': medalBronze,
  'medal-gold': medalGold,
  'medal-silver': medalSilver,
  'multiple-devices': multipleDevices,
  'open-book': openBook,
  palette,
  'phone-android': phoneAndroid,
  planner,
  'positive-dynamic': positiveDynamic,
  puzzle,
  rating,
  ruler,
  rules,
  settings,
  'smartphone-tablet': smartphoneTablet,
  sparkles,
  support,
  'web-page': webPage,
} as const;

/** Empty edge on each side of the drawings, as a share of their width. */
const FLAT_EDGE = 2 / 24;

export type FlatIconName = keyof typeof FLAT;

export interface FlatIconProps {
  name: FlatIconName;
  /** Drawn size in px. */
  size: number;
  className?: string;
  style?: CSSProperties;
}

/** Decorative color icon. Use it only when `useColorIcons()` is true. */
export function FlatIcon({ name, size, className = '', style }: FlatIconProps): React.JSX.Element {
  return (
    <img
      src={FLAT[name]}
      data-flat={name}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      className={`shrink-0 max-w-none ${className}`}
      style={style}
    />
  );
}

export interface ColorIconProps extends IconProps {
  line: ComponentType<IconProps>;
  flat: FlatIconName;
  /** Drawn size of the line icon in px. The color icon takes up the same height in its row. */
  size: number;
  /** Drawn size of the color icon in px. */
  colorSize: number;
  /** Grayscale and faded, for something the player has not reached yet. */
  muted?: boolean;
}

/** Decorative icon: in color or as a line, as the player has chosen (`useColorIcons`). */
export function ColorIcon({
  line: Line,
  flat,
  size,
  colorSize,
  muted = false,
  className = '',
  ...lineProps
}: ColorIconProps): React.JSX.Element {
  const inColor = useColorIcons();
  if (!inColor) return <Line size={size} className={className} {...lineProps} />;
  return (
    <FlatIcon
      name={flat}
      size={colorSize}
      className={`${muted ? 'grayscale opacity-45' : ''} ${className}`}
      style={{ marginBlock: (size - colorSize) / 2, marginInline: colorSize * -FLAT_EDGE }}
    />
  );
}

/** Pair a line icon with a color one for components that take an icon as a prop. */
export function pairIcons(
  line: ComponentType<IconProps>,
  flat: FlatIconName,
  colorSize: number,
): (props: IconProps) => React.JSX.Element {
  return function PairedIcon({ size, ...props }: IconProps) {
    return (
      <ColorIcon
        line={line}
        flat={flat}
        colorSize={colorSize}
        size={Number(size ?? colorSize)}
        {...props}
      />
    );
  };
}

export interface IconTileProps {
  line: ComponentType<IconProps>;
  flat: FlatIconName;
  /** Tile and line icon colors of the line icon. */
  background?: string;
  color?: string;
  size?: number;
  colorSize?: number;
  strokeWidth?: number;
}

/** Heading icon: a line icon on a tinted tile, or a bare color icon of the same outer size. */
export function IconTile({
  line,
  flat,
  background = 'var(--color-badge)',
  color = 'var(--color-on-badge)',
  size = 16,
  colorSize = 28,
  strokeWidth = 2.4,
}: IconTileProps): React.JSX.Element {
  const inColor = useColorIcons();
  return (
    <div
      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
      style={inColor ? undefined : { background, color }}
    >
      <ColorIcon
        line={line}
        flat={flat}
        size={size}
        colorSize={colorSize}
        strokeWidth={strokeWidth}
        style={{ marginLeft: 0 }}
      />
    </div>
  );
}
