import type { ComponentType, CSSProperties } from 'react';
import alarmClock from '../../assets/fluent/alarm-clock.svg';
import balanceScale from '../../assets/fluent/balance-scale.svg';
import barChart from '../../assets/fluent/bar-chart.svg';
import books from '../../assets/fluent/books.svg';
import brokenChain from '../../assets/fluent/broken-chain.svg';
import crescentMoon from '../../assets/fluent/crescent-moon.svg';
import crown from '../../assets/fluent/crown.svg';
import feather from '../../assets/fluent/feather.svg';
import fire from '../../assets/fluent/fire.svg';
import gear from '../../assets/fluent/gear.svg';
import keyboard from '../../assets/fluent/keyboard.svg';
import laptop from '../../assets/fluent/laptop.svg';
import lightBulb from '../../assets/fluent/light-bulb.svg';
import medalBronze from '../../assets/fluent/medal-bronze.svg';
import medalGold from '../../assets/fluent/medal-gold.svg';
import medalSilver from '../../assets/fluent/medal-silver.svg';
import mobilePhone from '../../assets/fluent/mobile-phone.svg';
import redQuestionMark from '../../assets/fluent/red-question-mark.svg';
import scroll from '../../assets/fluent/scroll.svg';
import shield from '../../assets/fluent/shield.svg';
import sparkles from '../../assets/fluent/sparkles.svg';
import straightRuler from '../../assets/fluent/straight-ruler.svg';
import sun from '../../assets/fluent/sun.svg';
import tearOffCalendar from '../../assets/fluent/tear-off-calendar.svg';
import technologist from '../../assets/fluent/technologist.svg';
import trophy from '../../assets/fluent/trophy.svg';
import wastebasket from '../../assets/fluent/wastebasket.svg';
import type { IconProps } from '../gameplay/icons.js';
import { MULTI_COLOR_THEME_ID, usePaletteStore } from './usePaletteStore.js';

/**
 * Fluent Emoji (flat) by Microsoft, MIT, see OPEN_SOURCE_LICENSES.md. The medals are drawn for this
 * app around the Fluent star.
 */
const FLUENT = {
  'alarm-clock': alarmClock,
  'balance-scale': balanceScale,
  'bar-chart': barChart,
  books,
  'broken-chain': brokenChain,
  'crescent-moon': crescentMoon,
  crown,
  feather,
  fire,
  gear,
  keyboard,
  laptop,
  'light-bulb': lightBulb,
  'medal-bronze': medalBronze,
  'medal-gold': medalGold,
  'medal-silver': medalSilver,
  'mobile-phone': mobilePhone,
  'red-question-mark': redQuestionMark,
  scroll,
  shield,
  sparkles,
  'straight-ruler': straightRuler,
  sun,
  'tear-off-calendar': tearOffCalendar,
  technologist,
  trophy,
  wastebasket,
} as const;

/** Empty edge on each side of the drawings, as a share of their width. */
const FLUENT_EDGE = 2 / 32;

export type FluentIconName = keyof typeof FLUENT;

/** Whether the current palette shows color icons instead of line icons. */
export function useColorIcons(): boolean {
  return usePaletteStore((s) => s.themeId === MULTI_COLOR_THEME_ID);
}

export interface FluentIconProps {
  name: FluentIconName;
  /** Drawn size in px. */
  size: number;
  className?: string;
  style?: CSSProperties;
}

/** Decorative color icon. Use it only in the multi-color palette. */
export function FluentIcon({
  name,
  size,
  className = '',
  style,
}: FluentIconProps): React.JSX.Element {
  return (
    <img
      src={FLUENT[name]}
      data-fluent={name}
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
  fluent: FluentIconName;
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
  fluent,
  size,
  colorSize,
  muted = false,
  className = '',
  ...lineProps
}: ColorIconProps): React.JSX.Element {
  const inColor = useColorIcons();
  if (!inColor) return <Line size={size} className={className} {...lineProps} />;
  return (
    <FluentIcon
      name={fluent}
      size={colorSize}
      className={`${muted ? 'grayscale opacity-45' : ''} ${className}`}
      style={{ marginBlock: (size - colorSize) / 2, marginInline: colorSize * -FLUENT_EDGE }}
    />
  );
}

/** Pair a line icon with a color one for components that take an icon as a prop. */
export function pairIcons(
  line: ComponentType<IconProps>,
  fluent: FluentIconName,
  colorSize: number,
): (props: IconProps) => React.JSX.Element {
  return function PairedIcon({ size, ...props }: IconProps) {
    return (
      <ColorIcon
        line={line}
        fluent={fluent}
        colorSize={colorSize}
        size={Number(size ?? colorSize)}
        {...props}
      />
    );
  };
}

export interface IconTileProps {
  line: ComponentType<IconProps>;
  fluent: FluentIconName;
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
  fluent,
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
        fluent={fluent}
        size={size}
        colorSize={colorSize}
        strokeWidth={strokeWidth}
        style={{ marginLeft: 0 }}
      />
    </div>
  );
}
