import type { ReactNode } from 'react';
import { useModalDialog } from './useModalDialog.js';

/** A short question about something that can not be undone. `children` tells what it changes. */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  onClose,
  onConfirm,
  children,
}: {
  /** Truthy while the question is on screen. */
  open: unknown;
  title: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
  children: ReactNode;
}): React.JSX.Element | null {
  const { dialogRef, backdropProps } = useModalDialog(open, onClose);
  if (!open) return null;
  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-desc"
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
          id="confirm-title"
          className="text-sm font-semibold m-0"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {title}
        </h3>
        <p
          id="confirm-desc"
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
          onClick={onConfirm}
          className="flex-1 h-8 rounded-lg font-semibold text-xs cursor-pointer border-none flex items-center justify-center transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--color-action)',
            color: 'var(--color-on-action)',
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
