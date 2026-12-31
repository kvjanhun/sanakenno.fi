import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeftIcon, CloseIcon } from '../gameplay/icons.js';
import { useModalDialog } from './useModalDialog.js';

export interface ModalShellProps {
  show?: boolean;
  title: string;
  titleId: string;
  onClose: () => void;
  onBack?: () => void;
  backLabel?: string;
  onEscape?: () => void;
  headerMeta?: ReactNode;
  subHeader?: ReactNode;
  /** Changing this remounts the scrollable body, so new content starts at the top. */
  bodyKey?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  style?: CSSProperties;
}

/**
 * Render a consistent centered native `<dialog>` modal with an edge-to-edge structured header bar,
 * optional inline header metadata and pinned sub-header slots, and a scrollable body.
 */
export function ModalShell({
  show = true,
  title,
  titleId,
  onClose,
  onBack,
  backLabel = 'Takaisin arkistoon',
  onEscape,
  headerMeta,
  subHeader,
  bodyKey,
  children,
  className = '',
  bodyClassName = '',
  style,
}: ModalShellProps): React.JSX.Element | null {
  const { dialogRef, backdropProps } = useModalDialog(show, onClose);

  if (!show) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      tabIndex={-1}
      className={`m-auto w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-sm phone-side-modal rounded-2xl overflow-hidden open:flex flex-col max-h-[88dvh] shadow-xl outline-none backdrop:bg-black/60 p-0 ${className}`}
      style={{
        backgroundColor: 'var(--color-bg-primary)',
        border: 'var(--border-width) solid var(--color-outline)',
        color: 'var(--color-text-primary)',
        ...style,
      }}
      onCancel={(e) => {
        e.preventDefault();
        (onEscape ?? onClose)();
      }}
      {...backdropProps}
    >
      <div
        data-modal-header
        className="px-4 py-2.5 border-b flex items-center justify-between gap-1.5 sm:gap-2 shrink-0"
        style={{
          backgroundColor: 'var(--color-modal-header)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center gap-1 min-w-0">
          {onBack && (
            <button
              type="button"
              aria-label={backLabel}
              onClick={onBack}
              className="-ml-2 -my-1 h-9 w-9 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors hover:bg-[var(--color-modal-header-hover)] active:scale-95 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
              style={{ color: 'var(--color-link)' }}
            >
              <ArrowLeftIcon size={18} />
            </button>
          )}
          <h2
            id={titleId}
            className="min-w-0 text-[15px] sm:text-base font-semibold leading-tight break-words m-0"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {headerMeta}
          <button
            type="button"
            aria-label="Sulje"
            onClick={onClose}
            className="-mr-2 -my-1 h-9 w-9 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors hover:bg-[var(--color-modal-header-hover)] active:scale-95 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            <CloseIcon size={18} strokeWidth={2.25} />
          </button>
        </div>
      </div>

      {subHeader && (
        <div data-modal-subheader className="shrink-0">
          {subHeader}
        </div>
      )}

      <div
        key={bodyKey}
        data-modal-body
        className={`flex-auto min-h-0 overflow-y-auto overscroll-contain px-4 ${subHeader ? 'pt-1 pb-3.5' : 'py-3.5'} ${bodyClassName}`}
      >
        {children}
      </div>
    </dialog>
  );
}
