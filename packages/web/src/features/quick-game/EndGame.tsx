import { QUICK_GAME_MAX_TRIES } from '@sanakenno/shared';
import { ConfirmDialog } from '../modals/ConfirmDialog.js';
import { readQuickRun } from './quick-storage.js';
import { useQuickGameStore } from './useQuickGameStore.js';

/** The button that ends a game while it stands still. */
export function EndGameButton({
  onClick,
  onCard = false,
}: {
  onClick: () => void;
  /** On a card, which has the color of a plain button. */
  onCard?: boolean;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 cursor-pointer rounded-xl border px-6 text-sm font-semibold"
      style={{
        backgroundColor: onCard ? 'var(--color-bg-primary)' : 'var(--color-button-plain)',
        borderColor: 'var(--color-outline)',
        color: 'var(--color-text-primary)',
      }}
    >
      Lopeta peli
    </button>
  );
}

/** The question before a game ends early. */
export function EndGameDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const isReplay = useQuickGameStore((s) => s.isReplay);
  const date = useQuickGameStore((s) => s.game?.date);
  const isLastTry = open && date && readQuickRun(date)?.number === QUICK_GAME_MAX_TRIES;
  return (
    <ConfirmDialog
      open={open}
      title="Lopetetaanko peli?"
      confirmLabel="Lopeta peli"
      onClose={onClose}
      onConfirm={() => {
        onClose();
        useQuickGameStore.getState().endEarly();
      }}
    >
      {isReplay
        ? 'Harjoitus päättyy tähän.'
        : isLastTry
          ? 'Tämä on päivän viimeinen yritys, joten päivän tulos lukittuu.'
          : 'Pisteet jäävät voimaan, ja tämä lasketaan yhdeksi yritykseksi.'}
    </ConfirmDialog>
  );
}
