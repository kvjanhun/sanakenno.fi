import type { ReactNode } from 'react';
import { ConfirmDialog } from './ConfirmDialog.js';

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
}): React.JSX.Element {
  return (
    <ConfirmDialog
      open={open}
      title="Paljastetaanko vastaukset?"
      confirmLabel="Paljasta vastaukset"
      onClose={onClose}
      onConfirm={onReveal}
    >
      {children}
    </ConfirmDialog>
  );
}
