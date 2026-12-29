import { ControlButton } from './ControlButton.js';
import { CheckIcon, DeleteIcon, ShareIcon, ShuffleIcon } from './icons.js';
import { ShareCopied } from './ShareCopied.js';
import { usePreventTouch } from './usePressAction.js';

export interface GameControlsProps {
  onDelete: () => void;
  onClear: () => void;
  onShuffle: () => void;
  onShare: () => void;
  shareCopied: boolean;
  onSubmit: () => void;
  disabled?: boolean;
}

type ShareProps = 'onShare' | 'shareCopied';

/** The keys in a row below the honeycomb ("Kennon alla"). Without `onShare` there is no share key. */
export function GameControls({
  onDelete,
  onClear,
  onShuffle,
  onShare,
  shareCopied = false,
  onSubmit,
  disabled = false,
}: Omit<GameControlsProps, ShareProps> &
  Partial<Pick<GameControlsProps, ShareProps>>): React.JSX.Element {
  const ref = usePreventTouch<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className="flex items-center justify-center gap-2.5 sm:gap-3"
      style={{ touchAction: 'none' }}
    >
      <ControlButton
        label="Poista"
        variant="neutral"
        Icon={DeleteIcon}
        className="w-20 h-11"
        onAction={onDelete}
        onLongPress={onClear}
        disabled={disabled}
      />
      <ControlButton
        label="Sekoita"
        variant="neutral"
        Icon={ShuffleIcon}
        className="w-12 h-11"
        onAction={onShuffle}
        disabled={disabled}
      />
      {onShare && (
        <div style={{ position: 'relative' }}>
          <ControlButton
            label="Jaa"
            variant="neutral"
            Icon={ShareIcon}
            className="w-12 h-11"
            onAction={onShare}
          />
          <ShareCopied show={shareCopied} />
        </div>
      )}
      <ControlButton
        label="OK"
        variant="accent"
        Icon={CheckIcon}
        className="w-20 h-11"
        onAction={onSubmit}
        disabled={disabled}
      />
    </div>
  );
}
