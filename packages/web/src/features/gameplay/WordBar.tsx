import type { ReactNode } from 'react';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { ControlButton } from './ControlButton.js';
import type { GameControlsProps } from './GameControls.js';
import { CheckIcon, DeleteIcon, ShareIcon, ShuffleIcon } from './icons.js';
import { ShareCopied } from './ShareCopied.js';
import { usePreventTouch, usePressAction } from './usePressAction.js';

export interface WordBarProps extends Omit<GameControlsProps, 'onShare' | 'shareCopied'> {
  /** The typed word. */
  children: ReactNode;
}

/**
 * The typed word and the keys on one line above the honeycomb ("Sanan vieressä"), mirrored for the
 * left hand.
 */
export function WordBar({
  onDelete,
  onClear,
  onShuffle,
  onSubmit,
  disabled = false,
  children,
}: WordBarProps): React.JSX.Element {
  const ref = usePreventTouch<HTMLDivElement>();
  const deletePress = usePressAction({ onAction: onDelete, onLongPress: onClear, disabled });
  const leftHanded = useDisplaySettingsStore((s) => s.leftHanded);
  const shuffle = (
    <ControlButton
      label="Sekoita"
      variant="neutral"
      Icon={ShuffleIcon}
      className="w-[52px] h-[46px] shrink-0"
      onAction={onShuffle}
      disabled={disabled}
    />
  );
  const accept = (
    <ControlButton
      label="OK"
      variant="accent"
      Icon={CheckIcon}
      className="w-[52px] h-[46px] shrink-0"
      onAction={onSubmit}
      disabled={disabled}
    />
  );
  const remove = (
    <button
      type="button"
      aria-label="Poista"
      {...deletePress}
      className={`flex h-[46px] w-11 shrink-0 items-center justify-center rounded-xl border-none bg-transparent p-0 focus-visible:outline-2 ${
        disabled ? 'cursor-default opacity-45' : 'cursor-pointer active:opacity-60'
      }`}
      style={{ color: 'var(--color-text-primary)', outlineColor: 'var(--color-link)' }}
    >
      <DeleteIcon size={20} strokeWidth={2.2} />
    </button>
  );
  return (
    <div
      ref={ref}
      className="flex items-center gap-2"
      style={{ touchAction: 'none' }}
      data-testid="word-bar"
    >
      {leftHanded ? accept : shuffle}
      <div
        className={`flex min-w-0 flex-1 items-center rounded-xl ${leftHanded ? 'pr-2.5' : 'pl-2.5'}`}
        style={{ backgroundColor: 'var(--color-bg-secondary)' }}
      >
        {leftHanded && remove}
        <div className="@container min-w-0 flex-1">{children}</div>
        {!leftHanded && remove}
      </div>
      {leftHanded ? shuffle : accept}
    </div>
  );
}

/** The share key of the word bar layout, which sits above the found words. */
export function InlineShareButton({
  onShare,
  shareCopied,
}: {
  onShare: () => void;
  shareCopied: boolean;
}): React.JSX.Element {
  const ref = usePreventTouch<HTMLButtonElement>();
  const press = usePressAction({ onAction: onShare });
  return (
    <div className="relative">
      <button
        ref={ref}
        type="button"
        aria-label="Jaa"
        {...press}
        className="-my-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 focus-visible:outline-2"
        style={{ color: 'var(--color-text-primary)', outlineColor: 'var(--color-link)' }}
      >
        <ShareIcon size={18} strokeWidth={2.2} />
      </button>
      <ShareCopied show={shareCopied} />
    </div>
  );
}
