import { useMemo, type ComponentType } from 'react';
import {
  getHoneycombCenterOverlayStops,
  getHoneycombCenterOverlayVariant,
  type ThemeId,
} from '@sanakenno/shared';
import { usePaletteStore } from '../theme/usePaletteStore.js';
import { useThemePreferenceStore } from '../theme/useThemePreferenceStore.js';
import type { IconProps } from './icons.js';
import { usePressAction } from './usePressAction.js';

function buildOverlayGradient(themeId: ThemeId, scheme: 'light' | 'dark'): string {
  const stops = getHoneycombCenterOverlayStops(getHoneycombCenterOverlayVariant(themeId, scheme));
  return `linear-gradient(180deg, ${stops
    .map(
      (stop) =>
        `color-mix(in srgb, ${stop.color} ${Math.round(stop.opacity * 100)}%, transparent) ${stop.offset}`,
    )
    .join(', ')})`;
}

type ControlVariant = 'neutral' | 'accent';

/** The gloss on the accept key, the same as on the center of the honeycomb. */
function useAccentGloss(): string {
  const themeId = usePaletteStore((s) => s.themeId);
  const scheme = useThemePreferenceStore((s) => s.resolvedScheme);
  return useMemo(() => buildOverlayGradient(themeId, scheme), [themeId, scheme]);
}

/** A rounded key of the game. */
export function ControlButton({
  label,
  variant,
  onAction,
  onLongPress,
  Icon,
  className = '',
  disabled = false,
}: {
  label: string;
  variant: ControlVariant;
  onAction: () => void;
  onLongPress?: () => void;
  Icon: ComponentType<IconProps>;
  className?: string;
  disabled?: boolean;
}): React.JSX.Element {
  const accentGloss = useAccentGloss();
  const isAccent = variant === 'accent';
  return (
    <button
      type="button"
      {...usePressAction({ onAction, onLongPress, disabled })}
      aria-label={label}
      className={`relative min-w-0 overflow-hidden rounded-xl text-sm font-medium transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 flex items-center justify-center ${
        disabled
          ? 'cursor-default opacity-45'
          : 'cursor-pointer active:translate-y-px active:scale-[0.985]'
      } ${className}`}
      style={{
        backgroundColor: 'transparent',
        color: isAccent ? 'var(--color-on-key)' : 'var(--color-text-primary)',
        border: `var(--border-width) solid ${isAccent ? 'var(--color-action-border)' : 'var(--color-hex-stroke)'}`,
        boxShadow: 'var(--shadow-key)',
        outlineColor: 'var(--color-link)',
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isAccent
            ? 'var(--color-key)'
            : 'linear-gradient(180deg, var(--color-hex-hi) 0%, var(--color-hex-lo) 100%)',
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isAccent
            ? accentGloss
            : 'linear-gradient(180deg, rgb(255 255 255 / 0.12) 0%, rgb(255 255 255 / 0.03) 40%, transparent 70%)',
          opacity: isAccent ? 0.7 : 1,
        }}
      />
      <span className="pointer-events-none relative z-10 flex items-center justify-center">
        <Icon size={18} strokeWidth={2.4} />
      </span>
    </button>
  );
}
