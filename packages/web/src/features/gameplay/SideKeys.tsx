import type { ComponentType, CSSProperties, ReactNode } from 'react';
import type { GameControlsProps } from './GameControls.js';
import {
  CheckIcon,
  DeleteIcon,
  ShareIcon,
  ShuffleIcon,
  UndoIcon,
  type IconProps,
} from './icons.js';
import { ShareCopied } from './ShareCopied.js';
import { usePreventTouch, usePressAction, type PressAction } from './usePressAction.js';

/** Drawings in px from the corner of the key. The honeycomb is drawn at the same scale. */
const SHAPES = {
  // A cell of radius 38, where letters have 46, so that the gap to the letters is 14 px and not 7.
  // Its outer side is a rounded rectangle.
  hexagon: {
    width: 88,
    height: 76,
    path: 'M32.9 0H76Q88 0 88 12V64Q88 76 76 76H32.9L0 57V19Z',
    iconX: 49,
  },
  narrow: {
    width: 45,
    height: 46,
    path: 'M12 0H33Q45 0 45 12V34Q45 46 33 46H12Q0 46 0 34V12Q0 0 12 0Z',
    iconX: 22.5,
  },
  small: {
    width: 48,
    height: 44,
    path: 'M12 0H36Q48 0 48 12V32Q48 44 36 44H12Q0 44 0 32V12Q0 0 12 0Z',
    iconX: 24,
  },
} as const;

/** The honeycomb is 264 px wide, and its center is 185 px from the outer edge of the right keys. */
const COMB_RIGHT_PX = 185 - 264 / 2;

interface SideKeyProps extends PressAction {
  label: string;
  shape: keyof typeof SHAPES;
  Icon: ComponentType<IconProps>;
  iconSize: number;
  accent?: boolean;
  style: CSSProperties;
}

/** A key drawn like the cells. Only its shape can be pressed, not the corners around it. */
function SideKey({
  label,
  shape,
  Icon,
  iconSize,
  accent = false,
  style,
  ...action
}: SideKeyProps): React.JSX.Element {
  const ref = usePreventTouch<HTMLButtonElement>();
  const press = usePressAction(action);
  const { width, height, path, iconX } = SHAPES[shape];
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
        color: accent ? 'var(--color-on-key)' : 'var(--color-text-primary)',
        outlineColor: 'var(--color-link)',
        touchAction: 'none',
        ...style,
      }}
    >
      {/* The gradients are those of the honeycomb, which is always on the same page */}
      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="absolute inset-0 overflow-visible"
      >
        <path
          d={path}
          className="pointer-events-auto"
          style={{
            cursor: press.disabled ? 'default' : 'pointer',
            fill: accent ? 'var(--color-key)' : 'url(#hex-outer-grad)',
            stroke: accent ? 'var(--color-key)' : 'var(--color-hex-stroke)',
            strokeWidth: 'var(--border-width)',
          }}
        />
        {accent && (
          <path d={path} style={{ fill: 'url(#hex-center-overlay)', pointerEvents: 'none' }} />
        )}
      </svg>
      <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: iconX }}>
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
 * moves left, because its place is measured from the right, where the larger keys are.
 */
export function SideKeys({
  onDelete,
  onClear,
  onShuffle,
  onShare,
  shareCopied,
  onSubmit,
  disabled = false,
  onRecall,
  canRecall,
  children,
}: SideKeysProps): React.JSX.Element {
  return (
    <div
      className="side-keys relative left-1/2 h-[264px] w-[min(100%+8px,370px)] -translate-x-1/2"
      data-testid="side-keys"
    >
      <div className="absolute top-0" style={{ right: COMB_RIGHT_PX }}>
        {children}
      </div>
      <SideKey
        label="Palauta viimeisin sana"
        shape="small"
        Icon={UndoIcon}
        iconSize={20}
        style={{ left: 0, top: 19 }}
        onAction={onRecall}
        disabled={disabled || !canRecall}
      />
      <SideKey
        label="Poista"
        shape="hexagon"
        Icon={DeleteIcon}
        iconSize={24}
        style={{ right: 0, top: 19 }}
        onAction={onDelete}
        onLongPress={onClear}
        disabled={disabled}
      />
      <SideKey
        label="Sekoita"
        shape="narrow"
        Icon={ShuffleIcon}
        iconSize={20}
        style={{ right: 0, top: 109 }}
        onAction={onShuffle}
        disabled={disabled}
      />
      <div className="absolute" style={{ left: 0, top: 201, width: 48, height: 44 }}>
        <SideKey
          label="Jaa"
          shape="small"
          Icon={ShareIcon}
          iconSize={20}
          style={{ left: 0, top: 0 }}
          onAction={onShare}
        />
        <ShareCopied show={shareCopied} alignLeft />
      </div>
      <SideKey
        label="OK"
        shape="hexagon"
        Icon={CheckIcon}
        iconSize={26}
        accent
        style={{ right: 0, top: 169 }}
        onAction={onSubmit}
        disabled={disabled}
      />
    </div>
  );
}
