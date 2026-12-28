import type { ComponentType } from 'react';
import type { ThemePreference } from '@sanakenno/shared';
import type { IconProps } from '../gameplay/icons.js';
import { useColorIcons } from './useDisplaySettingsStore.js';

const HALVES: Record<ThemePreference, [left: string, right: string]> = {
  system: ['var(--color-mode-light)', 'var(--color-mode-dark)'],
  light: ['var(--color-mode-light)', 'var(--color-mode-light)'],
  dark: ['var(--color-mode-dark)', 'var(--color-mode-dark)'],
};

export interface ModeIconProps {
  mode: ThemePreference;
  line: ComponentType<IconProps>;
}

/** Light, dark or automatic: a white, black or halved circle with color icons, else a line icon. */
export function ModeIcon({ mode, line: Line }: ModeIconProps): React.JSX.Element {
  const inColor = useColorIcons();
  if (!inColor) return <Line size={13} strokeWidth={2.5} className="shrink-0" />;
  const [left, right] = HALVES[mode];
  return (
    <span
      aria-hidden="true"
      data-testid={`mode-circle-${mode}`}
      className="mr-0.5 h-3.5 w-3.5 shrink-0 rounded-full"
      style={{
        background: `linear-gradient(90deg, ${left} 50%, ${right} 50%)`,
        boxShadow: '0 0 0 1px var(--color-mode-edge)',
      }}
    />
  );
}
