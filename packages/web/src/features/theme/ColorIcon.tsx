import type { ComponentType, CSSProperties } from 'react';
import alphabeticalSortingAz from '../../assets/flat-color/alphabetical-sorting-az.svg';
import approval from '../../assets/flat-color/approval.svg';
import automatic from '../../assets/flat-color/automatic.svg';
import barChart from '../../assets/flat-color/bar-chart.svg';
import brokenLink from '../../assets/flat-color/broken-link.svg';
import calendar from '../../assets/flat-color/calendar.svg';
import clock from '../../assets/flat-color/clock.svg';
import commandLine from '../../assets/flat-color/command-line.svg';
import copyright from '../../assets/flat-color/copyright.svg';
import dataProtection from '../../assets/flat-color/data-protection.svg';
import diploma2 from '../../assets/flat-color/diploma-2.svg';
import flashOn from '../../assets/flat-color/flash-on.svg';
import fullTrash from '../../assets/flat-color/full-trash.svg';
import globe from '../../assets/flat-color/globe.svg';
import idea from '../../assets/flat-color/idea.svg';
import info from '../../assets/flat-color/info.svg';
import landscape from '../../assets/flat-color/landscape.svg';
import medalBronze from '../../assets/flat-color/medal-bronze.svg';
import medalGold from '../../assets/flat-color/medal-gold.svg';
import medalSilver from '../../assets/flat-color/medal-silver.svg';
import multipleDevices from '../../assets/flat-color/multiple-devices.svg';
import nightLandscape from '../../assets/flat-color/night-landscape.svg';
import phoneAndroid from '../../assets/flat-color/phone-android.svg';
import planner from '../../assets/flat-color/planner.svg';
import positiveDynamic from '../../assets/flat-color/positive-dynamic.svg';
import puzzle from '../../assets/flat-color/puzzle.svg';
import rating from '../../assets/flat-color/rating.svg';
import ruler from '../../assets/flat-color/ruler.svg';
import rules from '../../assets/flat-color/rules.svg';
import settings from '../../assets/flat-color/settings.svg';
import smartphoneTablet from '../../assets/flat-color/smartphone-tablet.svg';
import type { IconProps } from '../gameplay/icons.js';
import { useMultiColor } from './usePaletteStore.js';

/**
 * Flat Color Icons by Icons8, MIT, see OPEN_SOURCE_LICENSES.md. The medals are made for this app
 * from the disc and the star of `rating`.
 */
const FLAT = {
  'alphabetical-sorting-az': alphabeticalSortingAz,
  approval,
  automatic,
  'bar-chart': barChart,
  'broken-link': brokenLink,
  calendar,
  clock,
  'command-line': commandLine,
  copyright,
  'data-protection': dataProtection,
  'diploma-2': diploma2,
  'flash-on': flashOn,
  'full-trash': fullTrash,
  globe,
  idea,
  info,
  landscape,
  'medal-bronze': medalBronze,
  'medal-gold': medalGold,
  'medal-silver': medalSilver,
  'multiple-devices': multipleDevices,
  'night-landscape': nightLandscape,
  'phone-android': phoneAndroid,
  planner,
  'positive-dynamic': positiveDynamic,
  puzzle,
  rating,
  ruler,
  rules,
  settings,
  'smartphone-tablet': smartphoneTablet,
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

/** Decorative color icon. Use it only in the multi-color palette. */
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

/** Decorative icon that is in color in the multi-color palette and a line icon in the others. */
export function ColorIcon({
  line: Line,
  flat,
  size,
  colorSize,
  muted = false,
  className = '',
  ...lineProps
}: ColorIconProps): React.JSX.Element {
  const inColor = useMultiColor();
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
  /** Tile and line icon colors in the one-accent palettes. */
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
  const inColor = useMultiColor();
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
