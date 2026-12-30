import type { ReactNode } from 'react';
import { useModalDialog } from './useModalDialog.js';

/** Asks before the answers of a puzzle are revealed. `children` tells what it changes. */
export function RevealDialog({
  open,
  onClose,
  onReveal,
  children,
}: {
  /** Truthy while the question is on screen. */
  open: unknown;
  onClose: () => void;
  onReveal: () => void;
  children: ReactNode;
}): React.JSX.Element | null {
  const { dialogRef, backdropProps } = useModalDialog(open, onClose);
  if (!open) return null;
  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-reveal-title"
      aria-describedby="confirm-reveal-desc"
      tabIndex={-1}
      className="m-auto w-[calc(100%-2rem)] max-w-xs rounded-xl p-4 open:flex flex-col gap-3 shadow-xl outline-none backdrop:bg-black/50"
      style={{
        backgroundColor: 'var(--color-bg-primary)',
        border: 'var(--border-width) solid var(--color-outline)',
        color: 'var(--color-text-primary)',
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      {...backdropProps}
    >
      <div className="flex flex-col gap-1 text-center">
        <h3
          id="confirm-reveal-title"
          className="text-sm font-semibold m-0"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Paljastetaanko vastaukset?
        </h3>
        <p
          id="confirm-reveal-desc"
          className="text-xs leading-relaxed m-0"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {children}
        </p>
      </div>

      <div className="flex gap-2 mt-1">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 h-8 rounded-lg font-medium text-xs cursor-pointer border flex items-center justify-center transition-colors"
          style={{
            backgroundColor: 'var(--color-button-plain)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          Takaisin
        </button>
        <button
          type="button"
          onClick={onReveal}
          className="flex-1 h-8 rounded-lg font-semibold text-xs cursor-pointer border-none flex items-center justify-center transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--color-action)',
            color: 'var(--color-on-action)',
          }}
        >
          Paljasta vastaukset
        </button>
      </div>
    </dialog>
  );
}
