import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import type { GameControlsProps } from './GameControls.js';
import {
  CheckIcon,
  DeleteIcon,
  ShareIcon,
  ShuffleIcon,
  UndoIcon,
  type IconProps,
} from './icons.js';
import { COMB_LARGE_KEY_SIDE_PX, SIDE_KEY_SHAPES } from './key-geometry.js';
import { ShareCopied } from './ShareCopied.js';
import { usePhoneLandscape } from './usePhoneLandscape.js';
import { usePreventTouch, usePressAction, type PressAction } from './usePressAction.js';

const TINTS = {
  delete: { icon: 'var(--color-on-message-error)', border: 'var(--color-time-red-fill)' },
  accept: { icon: 'var(--color-on-message-ok)', border: 'var(--color-time-green-fill)' },
} as const;

interface SideKeyProps extends PressAction {
  label: string;
  shape: keyof typeof SIDE_KEY_SHAPES;
  Icon: ComponentType<IconProps>;
  iconSize: number;
  /** Like a letter, like the center, or a tone apart from the letters. */
  look?: 'cell' | 'accent' | 'quiet';
  /** A soft red or green in place of the look. */
  tint?: keyof typeof TINTS;
  /** A wide border in the color of the tint. */
  border?: boolean;
  /** Drawn the other way round, for the left hand. */
  mirrored: boolean;
  style: CSSProperties;
}

/** A key drawn like the cells. Only its shape can be pressed, not the corners around it. */
export function SideKey({
  label,
  shape,
  Icon,
  iconSize,
  look = 'cell',
  tint,
  border = false,
  mirrored,
  style,
  ...action
}: SideKeyProps): React.JSX.Element {
  const ref = usePreventTouch<HTMLButtonElement>();
  const press = usePressAction(action);
  const { width, height, path, iconX } = SIDE_KEY_SHAPES[shape];
  const accent = look === 'accent';
  const plainFill = look === 'cell' ? 'url(#hex-outer-grad)' : 'var(--color-bg-secondary)';
  const tintGradient = `key-${tint}-grad`;
  const iconColor = accent ? 'var(--color-on-key)' : 'var(--color-text-primary)';
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      {...press}
      className={`pointer-events-none absolute border-none bg-transparent p-0 rounded-xl transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 ${
        press.disabled ? 'opacity-45' : 'active:translate-y-px active:scale-[0.985]'
      }`}
      style={{
        width,
        height,
        color: tint ? TINTS[tint].icon : iconColor,
        outlineColor: 'var(--color-link)',
        touchAction: 'none',
        ...style,
      }}
    >
      {/* The other gradients are those of the honeycomb, which is always on the same page */}
      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="absolute inset-0 overflow-visible"
        style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
      >
        {tint && (
          <defs>
            <linearGradient id={tintGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: `var(--color-key-${tint}-hi)` }} />
              <stop offset="100%" style={{ stopColor: `var(--color-key-${tint}-lo)` }} />
            </linearGradient>
          </defs>
        )}
        <path
          d={path}
          className="pointer-events-auto"
          style={{
            cursor: press.disabled ? 'default' : 'pointer',
            fill: tint ? `url(#${tintGradient})` : accent ? 'var(--color-key)' : plainFill,
            stroke: tint
              ? `var(--color-key-${tint}-lo)`
              : accent
                ? 'var(--color-key)'
                : 'var(--color-hex-stroke)',
            strokeWidth: 'var(--border-width)',
          }}
        />
        {tint && border && (
          <path
            d={path}
            style={{
              fill: 'none',
              stroke: TINTS[tint].border,
              strokeWidth: 3,
              pointerEvents: 'none',
            }}
          />
        )}
        {look === 'quiet' && !tint && (
          <path
            d={path}
            style={{
              fill: 'url(#hex-outer-grad)',
              fillOpacity: 0.55,
              pointerEvents: 'none',
            }}
          />
        )}
        {accent && (
          <path d={path} style={{ fill: 'url(#hex-center-overlay)', pointerEvents: 'none' }} />
        )}
      </svg>
      <span
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ left: mirrored ? width - iconX : iconX }}
      >
        <Icon size={iconSize} strokeWidth={2.2} />
      </span>
    </button>
  );
}

export interface SideKeysProps extends GameControlsProps {
  onRecall: () => void;
  /** Whether a word has been submitted on this board. */
  canRecall: boolean;
  /** The honeycomb. */
  children: ReactNode;
}

/**
 * The keys beside the honeycomb ("Kennon vieressä"). On a phone narrower than 390 px the honeycomb
 * moves away from the larger keys, because its place is measured from their side. They are on the
 * right, or on the left for the left hand.
 */
export function SideKeys({
  onDelete,
  onClear,
  onShuffle,
  onShare,
  shareCopied = false,
  onSubmit,
  disabled = false,
  onRecall,
  canRecall,
  children,
}: SideKeysProps): React.JSX.Element {
  const landscape = usePhoneLandscape();
  const mirrored = useDisplaySettingsStore((s) => s.leftHanded);
  const largeSide = mirrored ? 'left' : 'right';
  const smallSide = mirrored ? 'right' : 'left';
  return (
    <div
      className="side-keys relative left-1/2 h-[264px] w-[min(100%+8px,370px)] -translate-x-1/2"
      data-testid="side-keys"
    >
      <div className="absolute top-0" style={{ [largeSide]: COMB_LARGE_KEY_SIDE_PX }}>
        {children}
      </div>
      <SideKey
        label="Palauta viimeisin sana"
        shape="small"
        mirrored={mirrored}
        Icon={UndoIcon}
        iconSize={20}
        style={{ [smallSide]: 0, top: 19 }}
        onAction={onRecall}
        disabled={disabled || !canRecall}
      />
      <SideKey
        label="Poista"
        shape="hexagon"
        mirrored={mirrored}
        Icon={DeleteIcon}
        iconSize={24}
        style={{ [largeSide]: 0, top: 19 }}
        onAction={onDelete}
        onLongPress={onClear}
        disabled={disabled}
      />
      <SideKey
        label="Sekoita"
        shape="narrow"
        mirrored={mirrored}
        Icon={ShuffleIcon}
        iconSize={20}
        style={{ [largeSide]: 0, top: 109 }}
        onAction={onShuffle}
        disabled={disabled}
      />
      {onShare && (
        <div className="absolute" style={{ [smallSide]: 0, top: 201, width: 48, height: 44 }}>
          <SideKey
            label="Jaa"
            shape="small"
            mirrored={mirrored}
            Icon={ShareIcon}
            iconSize={20}
            style={{ left: 0, top: 0 }}
            onAction={onShare}
          />
          <ShareCopied show={shareCopied} align={smallSide} above={landscape} />
        </div>
      )}
      <SideKey
        label="OK"
        shape="hexagon"
        mirrored={mirrored}
        Icon={CheckIcon}
        iconSize={26}
        look="accent"
        style={{ [largeSide]: 0, top: 169 }}
        onAction={onSubmit}
        disabled={disabled}
      />
    </div>
  );
}
