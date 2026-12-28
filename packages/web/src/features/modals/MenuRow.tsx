import type { ComponentType, ReactNode } from 'react';
import { ChevronRightIcon, type IconProps } from '../gameplay/icons.js';

export interface MenuRowProps {
  icon: ComponentType<IconProps>;
  label: string;
  onClick?: () => void;
  /** Value shown before the chevron. */
  meta?: ReactNode;
  /** Colours the icon and label as an error, for actions that delete something. */
  destructive?: boolean;
  /** Signs a device out, which the multi-color palette also shows in red. */
  signsOut?: boolean;
  testId?: string;
}

/**
 * Bordered button row that opens another view, matching the closed `Collapsible` row.
 */
export function MenuRow({
  icon: Icon,
  label,
  onClick,
  meta,
  destructive = false,
  signsOut = false,
  testId,
}: MenuRowProps): React.JSX.Element {
  const [color, iconColor] = destructive
    ? ['var(--color-error)', 'var(--color-error)']
    : signsOut
      ? ['var(--color-sign-out)', 'var(--color-sign-out-icon)']
      : ['var(--color-text-primary)', 'var(--color-icon)'];
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer text-left transition-opacity hover:opacity-85 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
      style={{
        backgroundColor:
          destructive || signsOut ? 'var(--color-danger-soft)' : 'var(--color-raised)',
        borderColor: 'var(--color-outline)',
        color,
      }}
    >
      <span className="flex items-center gap-2 min-w-0">
        <Icon size={16} className="shrink-0" style={{ color: iconColor }} />
        <span className="text-[13px] font-semibold">{label}</span>
      </span>
      <span className="flex items-center gap-1 shrink-0">
        {meta}
        <ChevronRightIcon
          size={14}
          strokeWidth={2.5}
          className="shrink-0"
          style={{ color: 'var(--color-text-secondary)' }}
        />
      </span>
    </button>
  );
}
