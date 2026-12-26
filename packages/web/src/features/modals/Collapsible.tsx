import type { ComponentType, ReactNode } from 'react';
import { ChevronDownIcon, type IconProps } from '../gameplay/icons.js';

export interface CollapsibleProps {
  icon: ComponentType<IconProps>;
  title: string;
  /** Collapsibles sharing a group name close each other, so at most one of them is open. */
  group?: string;
  children: ReactNode;
}

/**
 * The `name` attribute makes `<details>` exclusive natively. Browsers without support for it
 * (e.g. Safari before 17.2) leave the others open, so close them when a row is clicked open.
 */
function closeOthersInGroup(summary: HTMLElement, group: string): void {
  const own = summary.closest('details');
  if (own?.open) return;
  for (const other of document.querySelectorAll('details')) {
    if (other !== own && other.getAttribute('name') === group) other.open = false;
  }
}

/**
 * Bordered disclosure row with an icon, title and chevron, built on native `<details>`.
 */
export function Collapsible({
  icon: Icon,
  title,
  group,
  children,
}: CollapsibleProps): React.JSX.Element {
  return (
    <details
      name={group}
      className="group rounded-lg border bg-[var(--color-bg-primary)] border-[var(--color-border)] open:border-[color-mix(in_srgb,var(--color-accent)_55%,var(--color-border))] transition-colors"
    >
      <summary
        onClick={group ? (e) => closeOthersInGroup(e.currentTarget, group) : undefined}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg cursor-pointer text-left list-none [&::-webkit-details-marker]:hidden transition-opacity hover:opacity-85 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        style={{ color: 'var(--color-text-primary)' }}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon size={16} className="shrink-0" style={{ color: 'var(--color-accent)' }} />
          <span className="text-[13px] font-semibold truncate">{title}</span>
        </span>
        <ChevronDownIcon
          size={14}
          strokeWidth={2.5}
          className="shrink-0 transition-transform duration-150 group-open:rotate-180 text-[var(--color-text-secondary)] group-open:text-[var(--color-accent)]"
        />
      </summary>

      <div
        className="collapsible-content px-3 pt-2.5 pb-3 border-t"
        style={{ borderColor: 'var(--color-border)' }}
      >
        {children}
      </div>
    </details>
  );
}
